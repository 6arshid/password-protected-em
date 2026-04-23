/**
 * Storage collections for the Password Protected EM plugin.
 */

import type { PluginStorageConfig } from "emdash";

export type PasswordProtectedStorage = PluginStorageConfig & {
	passwords: {
		indexes: [
			"contentId",
			"contentType",
			"active",
			"createdAt",
			["contentId", "active"],
			["contentType", "active"],
		];
		uniqueIndexes: [];
	};
	accessLogs: {
		indexes: [
			"contentId",
			"status",
			"ipAddress",
			"createdAt",
			["contentId", "status"],
			["ipAddress", "createdAt"],
			["status", "createdAt"],
		];
		uniqueIndexes: [];
	};
};

export const PASSWORD_PROTECTED_STORAGE_CONFIG = {
	passwords: {
		indexes: [
			"contentId",
			"contentType",
			"active",
			"createdAt",
			["contentId", "active"],
			["contentType", "active"],
		] as const,
		uniqueIndexes: [] as const,
	},
	accessLogs: {
		indexes: [
			"contentId",
			"status",
			"ipAddress",
			"createdAt",
			["contentId", "status"],
			["ipAddress", "createdAt"],
			["status", "createdAt"],
		] as const,
		uniqueIndexes: [] as const,
	},
} satisfies PluginStorageConfig;
