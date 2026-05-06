interface HookStatus {
    sessionStart: boolean;
    preCompact: boolean;
    stop: boolean;
}
export declare function hasClaudeCodeHooks(projectRoot: string): HookStatus;
export declare function addClaudeCodeHooks(projectRoot: string): void;
export {};
