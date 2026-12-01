import { randomUUID } from 'node:crypto';

export type MemberPhotoPaths = { originalPath: string | null; cutoutPath: string | null };

type Options = {
  folder: string;
  currentPaths: MemberPhotoPaths;
  original: Buffer | null;
  cutout: Buffer | null;
  uploadWebp: (path: string, data: Buffer) => Promise<void>;
  uploadPng: (path: string, data: Buffer) => Promise<void>;
  removePaths: (paths: string[]) => Promise<void>;
  updateMember: (paths: MemberPhotoPaths) => Promise<void>;
  readMemberPaths?: () => Promise<MemberPhotoPaths | null>;
  createRevisionId?: () => string;
};

async function removeBestEffort(paths: string[], removePaths: Options['removePaths']) {
  if (!paths.length) return;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await removePaths(paths);
      return;
    } catch {
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  // Keep the committed database state intact; orphan cleanup can be retried operationally.
  console.error('[member-photo-update] Storage object cleanup failed after retry.');
}

/** Upload versioned objects first, commit their paths second, then remove superseded objects. */
export async function commitMemberPhotoUpdate(options: Options): Promise<MemberPhotoPaths> {
  const revision = (options.createRevisionId ?? randomUUID)();
  const stagedPaths: string[] = [];
  const nextPaths: MemberPhotoPaths = { ...options.currentPaths };
  let stagedOriginalPath: string | null = null;
  let stagedCutoutPath: string | null = null;

  if (options.original) {
    stagedOriginalPath = `${options.folder}/revisions/${revision}-original.webp`;
    nextPaths.originalPath = stagedOriginalPath;
    stagedPaths.push(stagedOriginalPath);
  }
  if (options.cutout) {
    stagedCutoutPath = `${options.folder}/revisions/${revision}-cutout.png`;
    nextPaths.cutoutPath = stagedCutoutPath;
    stagedPaths.push(stagedCutoutPath);
  } else if (options.original && nextPaths.cutoutPath) {
    nextPaths.cutoutPath = null;
  }

  try {
    if (options.original && stagedOriginalPath) await options.uploadWebp(stagedOriginalPath, options.original);
    if (options.cutout && stagedCutoutPath) await options.uploadPng(stagedCutoutPath, options.cutout);
  } catch (error) {
    await removeBestEffort(stagedPaths, options.removePaths);
    throw error;
  }

  try {
    await options.updateMember(nextPaths);
  } catch (error) {
    // A lost DB response can be ambiguous: the UPDATE may have committed. Only remove
    // staged files when a follow-up read confirms the DB does not reference them.
    let persistedPaths: MemberPhotoPaths | null = null;
    let readSucceeded = false;
    if (stagedPaths.length && options.readMemberPaths) {
      try {
        persistedPaths = await options.readMemberPaths();
        readSucceeded = true;
      } catch {
        // Keep staged files if persistence cannot be determined; a dangling object is
        // safer than a committed row pointing at a file we just deleted.
      }
    }
    if (readSucceeded && persistedPaths?.originalPath === nextPaths.originalPath && persistedPaths?.cutoutPath === nextPaths.cutoutPath) {
      // The DB committed despite the failed response. Continue as success and clean old files.
    } else {
      if (readSucceeded) await removeBestEffort(stagedPaths, options.removePaths);
      throw error;
    }
  }

  const oldPaths = [options.currentPaths.originalPath, options.currentPaths.cutoutPath]
    .filter((path): path is string => Boolean(path))
    .filter((path) => path !== nextPaths.originalPath && path !== nextPaths.cutoutPath);
  await removeBestEffort([...new Set(oldPaths)], options.removePaths);
  return nextPaths;
}
