import type { MemoirConfig, CurrentSession, DecisionEntry, SessionArchive } from "../types.js";
export declare function ensureMemoirDir(projectRoot: string): void;
export declare function writeConfig(projectRoot: string, config: MemoirConfig): void;
export declare function writeCurrentMd(projectRoot: string, session: CurrentSession): void;
export declare function writeDecisionEntry(projectRoot: string, entry: DecisionEntry): void;
export declare function archiveSession(projectRoot: string, archive: SessionArchive): void;
export declare function updateIndexMd(projectRoot: string): void;
