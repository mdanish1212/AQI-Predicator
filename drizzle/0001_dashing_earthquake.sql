CREATE TABLE `alert_events` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`locationId` int NOT NULL,
	`forecastId` bigint,
	`state` enum('Normal','Watch','Hazardous') NOT NULL,
	`threshold` double NOT NULL,
	`predictedAqi` double NOT NULL,
	`message` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`resolvedAt` timestamp,
	CONSTRAINT `alert_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `alert_rules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`locationId` int NOT NULL,
	`watchThreshold` double NOT NULL DEFAULT 101,
	`hazardousThreshold` double NOT NULL DEFAULT 151,
	`isEnabled` int NOT NULL DEFAULT 1,
	`notifyOwner` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `alert_rules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `feature_store` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`locationId` int NOT NULL,
	`observedAt` timestamp NOT NULL,
	`featureVersion` varchar(32) NOT NULL DEFAULT 'v1',
	`features` json NOT NULL,
	`target24h` double,
	`target48h` double,
	`target72h` double,
	`completeness` double NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `feature_store_id` PRIMARY KEY(`id`),
	CONSTRAINT `feature_store_location_observed_version_unique` UNIQUE(`locationId`,`observedAt`,`featureVersion`)
);
--> statement-breakpoint
CREATE TABLE `forecasts` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`locationId` int NOT NULL,
	`modelId` int,
	`generatedAt` timestamp NOT NULL DEFAULT (now()),
	`validAt` timestamp NOT NULL,
	`horizon` enum('24h','48h','72h') NOT NULL,
	`predictedAqi` double NOT NULL,
	`lowerBound` double,
	`upperBound` double,
	`category` varchar(32) NOT NULL,
	`shapValues` json,
	`advisory` text,
	CONSTRAINT `forecasts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `locations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(80) NOT NULL,
	`name` varchar(120) NOT NULL,
	`country` varchar(80) NOT NULL,
	`latitude` double NOT NULL,
	`longitude` double NOT NULL,
	`timezone` varchar(80) NOT NULL DEFAULT 'UTC',
	`isDefault` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `locations_id` PRIMARY KEY(`id`),
	CONSTRAINT `locations_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `model_metrics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`modelId` int NOT NULL,
	`horizon` enum('24h','48h','72h') NOT NULL,
	`rmse` double NOT NULL,
	`mae` double NOT NULL,
	`r2` double NOT NULL,
	`sampleCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `model_metrics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `model_registry` (
	`id` int AUTO_INCREMENT NOT NULL,
	`modelName` varchar(120) NOT NULL,
	`version` varchar(64) NOT NULL,
	`algorithm` varchar(80) NOT NULL,
	`status` enum('candidate','production','archived') NOT NULL DEFAULT 'candidate',
	`featureSchema` json NOT NULL,
	`trainingWindowStart` timestamp NOT NULL,
	`trainingWindowEnd` timestamp NOT NULL,
	`artifactUri` varchar(500),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`promotedAt` timestamp,
	CONSTRAINT `model_registry_id` PRIMARY KEY(`id`),
	CONSTRAINT `model_registry_name_version_unique` UNIQUE(`modelName`,`version`)
);
--> statement-breakpoint
CREATE TABLE `observations` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`locationId` int NOT NULL,
	`observedAt` timestamp NOT NULL,
	`source` enum('aqicn','openweather','cached') NOT NULL,
	`aqi` double,
	`pm25` double,
	`pm10` double,
	`o3` double,
	`no2` double,
	`so2` double,
	`co` double,
	`temperature` double,
	`humidity` double,
	`pressure` double,
	`windSpeed` double,
	`windDirection` double,
	`precipitation` double,
	`qualityStatus` enum('valid','partial','stale','rejected') NOT NULL DEFAULT 'valid',
	`rawPayload` json,
	`ingestedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `observations_id` PRIMARY KEY(`id`),
	CONSTRAINT `observations_location_observed_unique` UNIQUE(`locationId`,`observedAt`)
);
--> statement-breakpoint
CREATE TABLE `pipeline_runs` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`pipeline` enum('ingestion','features','backfill','training','prediction') NOT NULL,
	`pipelineStatus` enum('running','success','failed') NOT NULL DEFAULT 'running',
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`finishedAt` timestamp,
	`recordsProcessed` int NOT NULL DEFAULT 0,
	`message` text,
	CONSTRAINT `pipeline_runs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `schedule_jobs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(120) NOT NULL,
	`pipeline` enum('features','training') NOT NULL,
	`cronExpression` varchar(32) NOT NULL,
	`scheduleCronTaskUid` varchar(65),
	`isEnabled` int NOT NULL DEFAULT 1,
	`lastRunAt` timestamp,
	`nextRunAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `schedule_jobs_id` PRIMARY KEY(`id`),
	CONSTRAINT `schedule_jobs_name_unique` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE INDEX `alert_events_location_created_idx` ON `alert_events` (`locationId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `feature_store_observed_at_idx` ON `feature_store` (`observedAt`);--> statement-breakpoint
CREATE INDEX `forecasts_location_valid_idx` ON `forecasts` (`locationId`,`validAt`);--> statement-breakpoint
CREATE INDEX `model_metrics_model_idx` ON `model_metrics` (`modelId`);--> statement-breakpoint
CREATE INDEX `observations_observed_at_idx` ON `observations` (`observedAt`);--> statement-breakpoint
CREATE INDEX `pipeline_runs_started_idx` ON `pipeline_runs` (`startedAt`);--> statement-breakpoint
CREATE INDEX `schedule_jobs_task_uid_idx` ON `schedule_jobs` (`scheduleCronTaskUid`);