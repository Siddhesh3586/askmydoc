# AskMyDoc — In-Browser RAG Demo

Paste a document, ask questions, get answers with source citations.

- **Chunking**: overlapping word-window chunks (adjustable size), visualized
- **Indexing**: TF-IDF vectors built in the browser
- **Retrieval**: cosine similarity top-k chunk search
- **Cited answers**: extractive answers with chunk citations and match %

Honest label: production RAG uses embeddings + vector DB + LLM; the concepts
(chunking, retrieval, citations) are the same and run live here. Documents
never leave the browser.

Built with HTML, CSS and vanilla JavaScript.
