CREATE TABLE `fetch_logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sourceId` int,
	`status` enum('success','error') NOT NULL,
	`articlesFound` int DEFAULT 0,
	`articlesAdded` int DEFAULT 0,
	`errorMessage` text,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`completedAt` timestamp,
	CONSTRAINT `fetch_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `news_articles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sourceId` int NOT NULL,
	`externalId` varchar(512) NOT NULL,
	`title` text NOT NULL,
	`titleNl` text,
	`summary` text,
	`summaryNl` text,
	`content` text,
	`contentNl` text,
	`originalUrl` text NOT NULL,
	`imageUrl` text,
	`originalLanguage` enum('nl','en') NOT NULL,
	`isTranslated` boolean NOT NULL DEFAULT false,
	`publishedAt` timestamp NOT NULL,
	`fetchedAt` timestamp NOT NULL DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `news_articles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `news_sources` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(128) NOT NULL,
	`slug` varchar(64) NOT NULL,
	`feedUrl` text NOT NULL,
	`language` enum('nl','en') NOT NULL,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `news_sources_id` PRIMARY KEY(`id`),
	CONSTRAINT `news_sources_slug_unique` UNIQUE(`slug`)
);
