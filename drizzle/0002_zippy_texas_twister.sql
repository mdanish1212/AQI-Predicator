CREATE TABLE `model_experiments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`runId` bigint,
	`algorithm` varchar(80) NOT NULL,
	`status` enum('candidate','production','archived') NOT NULL DEFAULT 'candidate',
	`metrics` json NOT NULL,
	`trainingRows` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `model_experiments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `model_experiments_run_idx` ON `model_experiments` (`runId`);--> statement-breakpoint
CREATE INDEX `model_experiments_algorithm_idx` ON `model_experiments` (`algorithm`);