# ShimmyPDF: lessons

- Five builders in one folder worked with a small core written first, a written contract, one owner per file and markup types that only describe primitives (screen and PDF writer share them).
- Each builder's tests passed alone; a separate end-to-end checker still found toolbar overflow, a missing touch Undo and a double paste. Plan the checker from the start.
- A cache that stores "loading" hands later callers nothing. Cache the promise. It showed as a test failing one run in four, so run a new test several times.
- In a cloud session the proxy signs Supabase requests, so a curl test is not an anonymous test. Test anon rights in SQL.
