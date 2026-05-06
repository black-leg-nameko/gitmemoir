"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_CONFIG = void 0;
exports.DEFAULT_CONFIG = {
    version: 1,
    retention_days: 7,
    max_inject_tokens: 300,
    rotate_sessions: 30,
    decisions_in_inject: 5,
    llm: {
        enabled: false,
        provider: null,
        model: null,
    },
    ignore_patterns: ["node_modules/**", ".env*", "*.lock"],
};
