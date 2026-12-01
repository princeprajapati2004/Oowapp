TASK: Complete Project Folder & File Structure Refactoring – Oowapp

Act as a Senior Full-Stack Software Architect with extensive experience in Next.js, TypeScript, Node.js, Prisma, and scalable enterprise application architecture.

I have already created Docs/INFRASTRUCTURE.md, which contains the analysis of the existing project architecture and file responsibilities.

Now I want you to completely reorganize the project's FILE AND FOLDER STRUCTURE to make it clean, professional, scalable, maintainable, and easy for developers to understand.

PRIMARY OBJECTIVE

The current project has files scattered across folders without a consistent organizational structure.

Your responsibility is to:

Create a proper and logical folder hierarchy.
Separate frontend and backend responsibilities wherever technically appropriate.
Organize middleware, database, services, utilities, configurations, types, and integrations into dedicated folders.
Group related files together.
Rename poorly named files where necessary.
Move files from random locations into their appropriate directories.
Eliminate unnecessary structural confusion.

Think like a senior architect designing the folder structure of a large-scale production SaaS application.

1. ANALYZE BEFORE MODIFYING

Before making any changes:

Read Docs/INFRASTRUCTURE.md completely.
Inspect the actual project directory.
Understand every file's responsibility and dependencies.
Identify all import paths, dynamic imports, aliases, route conventions, and configuration references.
Identify files that must remain in specific locations because of Next.js, Prisma, deployment, or third-party framework requirements.
Design the complete proposed folder structure before moving anything.

Do not blindly follow an example folder structure. Design the best architecture based on the actual application.

2. CREATE A PROFESSIONAL FOLDER STRUCTURE

Organize the application into clearly defined architectural areas.

Consider the following separation:

frontend/ – UI components, pages, layouts, hooks, and client-side functionality.
backend/ – Server-side business logic, controllers, services, and server utilities.
middleware/ – Authentication, authorization, validation, request processing, and error handling.
database/ – Database configuration, connection management, schemas, migrations, and database utilities.
shared/ – Common types, constants, schemas, and utilities used by frontend and backend.
integrations/ – External APIs, payment gateways, printing, email, notifications, and third-party integrations.
infrastructure/ – Deployment, environment configuration, build tools, and operational configuration.
scripts/ – Database scripts, seeders, maintenance, and automation.
Docs/ – Project documentation.

These are architectural guidelines, not mandatory folder names.

IMPORTANT: Because this is a Next.js application, preserve framework-required locations and conventions. Do not move src/app or other framework-sensitive files simply to force a frontend/backend folder separation.

For example, Next.js route handlers must remain in valid App Router locations. Organize their supporting logic into appropriate backend modules instead.

3. ORGANIZE FILES BY RESPONSIBILITY

Apply these rules throughout the project:

All related files should be grouped logically.
Avoid placing hundreds of unrelated files inside one folder.
Avoid unnecessary nested folders.
Separate frontend components from backend services.
Separate reusable UI components from feature-specific components.
Separate database logic from business logic.
Separate external integrations from internal application services.
Group files belonging to the same business domain together where appropriate.

For example, related order functionality should have a clear and consistent organization rather than being scattered across unrelated directories.

Apply the same principle to:

Products
Categories
Orders
Payments
Subscriptions
Customers
Staff
Authentication
Reports
Notifications
Printing
Inventory
Purchasing
Returns
Analytics
Business management
4. RENAME FILES WHERE NECESSARY

You have permission to rename files and folders.

Improve inconsistent, unclear, abbreviated, or misleading names.

Naming conventions:

Use consistent kebab-case for filenames.
Use meaningful and descriptive names.
Avoid generic names when a more specific name is appropriate.
Avoid unnecessary abbreviations.
Maintain consistent naming across related modules.
Do not rename framework-required files such as page.tsx, layout.tsx, route.ts, or middleware.ts when their names are dictated by framework conventions.

Every rename must preserve the original functionality and update all references.

5. PRESERVE 100% EXISTING FUNCTIONALITY

This is the most important requirement.

DO NOT CHANGE BUSINESS LOGIC OR APPLICATION BEHAVIOR.

Your task is structural refactoring, not application redevelopment.

You must preserve:

All frontend pages and routes.
All API endpoints and HTTP methods.
All authentication and authorization flows.
All database queries and Prisma models.
All middleware behavior.
All payment integrations.
All subscription functionality.
All printing functionality.
All background jobs and cron tasks.
All external integrations.
All environment variable names.
All existing functionality and user workflows.

When moving or renaming files:

Update every affected import.
Update dynamic imports.
Update TypeScript path aliases where necessary.
Update configuration references.
Update test references.
Update script references.
Update any file-system paths used at runtime.
Update documentation references.
Check for circular dependencies introduced by the new structure.

Do not change API URLs, route paths, database schemas, function signatures, or exported behavior.

6. HANDLE NEXT.JS AND PRISMA CAREFULLY

This project uses Next.js App Router and Prisma.

Pay special attention to:

src/app/ routing conventions.
API route handlers.
Server Components and Client Components.
Server-only modules.
use client directives.
Middleware and proxy conventions.
Prisma schema and migrations.
Generated Prisma Client.
Build configuration.
Static assets.
Public files.
Environment variables.

Never move framework-required files into arbitrary locations.

Keep generated files in their appropriate locations and preserve their generation workflow.

7. EXECUTION STRATEGY

Perform the restructuring in controlled phases.

Phase 1 – Architecture Planning

Read the existing infrastructure documentation.
Inspect the actual codebase.
Design the new directory structure.
Map every existing file to its proposed destination.

Phase 2 – Structural Refactoring

Create the new folders.
Move files.
Rename files where appropriate.
Update imports and references.
Update configuration and aliases.

Phase 3 – Dependency Verification

Search for broken imports.
Check dynamic imports.
Check route references.
Check configuration paths.
Check scripts and runtime file paths.
Check circular dependencies.

Phase 4 – Build and Quality Verification Run the available project checks, including:

TypeScript type checking.
ESLint.
Production build.
Existing tests.
Prisma validation and generation where appropriate.

Fix issues caused by your restructuring.

Do not hide errors using any, @ts-ignore, disabled lint rules, or weakened TypeScript configuration.

If an existing issue is unrelated to the refactoring, document it separately.

Phase 5 – Documentation Update

Update Docs/INFRASTRUCTURE.md to reflect the final folder structure.

Also create:

Docs/FILE_STRUCTURE.md

This document must contain:

Complete final directory tree.
Explanation of every major folder.
Frontend folder responsibilities.
Backend folder responsibilities.
Middleware organization.
Database organization.
Shared modules.
External integrations.
Configuration locations.
Naming conventions.
Where developers should create new files in the future.
8. STRICT RESTRICTIONS
Do not delete functional files.
Do not remove existing features.
Do not rewrite working modules.
Do not modify business logic.
Do not change database schemas.
Do not change API contracts.
Do not change environment variable names.
Do not replace working implementations with new implementations.
Do not create duplicate copies of existing functionality.
Do not move files into folders that violate Next.js conventions.
Do not leave broken imports or unresolved references.
Do not claim successful verification unless the relevant checks actually pass.

If a file's responsibility is unclear, investigate its imports and usage before deciding where it belongs.

9. FINAL DELIVERABLE

At completion, provide:

Final project directory structure.
Summary of folders created.
Summary of files moved.
Summary of files renamed.
Summary of import paths updated.
List of files intentionally kept in their original locations and why.
TypeScript verification results.
ESLint results.
Production build results.
Test results.
Any remaining issues.

The final result should look like a professionally architected enterprise-level SaaS project.

FINAL INSTRUCTION:

Take ownership of the entire file-level restructuring.

Do not stop after suggesting a folder structure. Actually implement the changes in the project.

Your goal is to transform Oowapp's messy file organization into a clean, consistent, scalable architecture while preserving every existing feature, route, API, function, and business behavior.

Prioritize correctness and functionality over speed. If a structural change cannot be made safely, leave that file in place and explain why.