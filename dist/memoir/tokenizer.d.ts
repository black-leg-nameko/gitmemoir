export declare function estimateTokens(text: string): number;
export declare function truncateToTokenLimit(text: string, limit: number): {
    text: string;
    truncated: boolean;
};
