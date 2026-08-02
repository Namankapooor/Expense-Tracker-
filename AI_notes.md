# AI_NOTES.md

# AI Usage Notes

## AI Tools Used

I used ChatGPT as a development assistant during this project. AI was used to:

- Brainstorm the overall project structure.
- Generate initial Express.js route and controller scaffolding.
- Suggest validation approaches for incoming request data.
- Explain Node.js and Express concepts when I was unsure.
- Help write and improve parts of the README.
- Suggest ideas for test cases and edge cases.
- Help debug implementation issues and error messages.

---

## What I Implemented and Verified Myself

Although AI assisted with suggestions, I implemented, integrated, and verified the project myself.

This includes:

- Implementing the expense CRUD API.
- Implementing JSON file persistence.
- Connecting API routes with the service layer.
- Implementing filtering by category.
- Implementing expense total calculations.
- Implementing monthly summary functionality.
- Writing and organizing the project structure.
- Running the application and manually testing every endpoint.
- Running the Jest test suite and fixing issues until all tests passed.

---

## Changes Made to AI Suggestions

I did not use AI-generated code without reviewing it.

I modified AI suggestions to:

- Match the project folder structure.
- Improve error handling.
- Simplify some implementations.
- Ensure the API matched the assignment requirements.
- Make the code style consistent throughout the project.

Whenever AI-generated code did not fit the project or was unnecessarily complex, I rewrote or simplified it before using it.

---

## AI Suggestions I Chose Not to Use

I intentionally chose not to implement several AI suggestions because they were outside the assignment scope, including:

- Using a database such as MongoDB or PostgreSQL.
- Adding authentication or user accounts.
- Implementing ORM libraries.
- Adding advanced caching.
- Adding unnecessary third-party packages.

Instead, I used local JSON file storage because it matched the assignment requirements.

---

## Validation

Before submission I verified that:

- The API endpoints function correctly.
- Expense data persists correctly in the JSON file.
- Validation works for invalid requests.
- All automated tests pass.
- The README instructions work from a clean setup.