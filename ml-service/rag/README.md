# SickleSathi RAG Knowledge Base & Atlas Vector Search Setup

This folder stores the ingestion script, index definition, and local fallback retrieval engine for grounded guideline explanations shown in the ASHA portal's **Risk Assessment** card.

## Data Sources
Only public-domain official guidelines or licensed documents listed in [`docs/knowledge/SOURCES.md`](../../docs/knowledge/SOURCES.md) may be placed in `docs/knowledge/`.

## Running Ingestion
```bash
# Uses docs/knowledge/ by default and writes ml-service/rag/chunks_index.json
# Also writes to MongoDB `guideline_chunks` when MONGODB_URI and pymongo are installed.
python ml-service/rag/ingest.py
```

Environment variables (read from process env, never hardcoded):
- `MONGODB_URI` — MongoDB Atlas or local connection string
- `MONGODB_DATABASE` — defaults to `sicklesathi`
- `LLM_PROVIDER` — e.g. `openai_compatible` or `nvidia`
- `LLM_BASE_URL` — OpenAI-compatible API base URL (e.g. `https://integrate.api.nvidia.com/v1`)
- `LLM_API_KEY` — API key (placeholder only in `.env.example`)
- `LLM_MODEL` — chat model identifier
- `EMBEDDING_MODEL` — multilingual embedding model identifier
- `RAG_SIMILARITY_THRESHOLD` — minimum score required before returning guideline proof (default `0.20` for lexical fallback, `0.65` recommended for dense embeddings)

## Atlas Vector Search Index Setup
1. Run `python ml-service/rag/ingest.py` with `EMBEDDING_MODEL` configured so each document in `guideline_chunks` contains an `embedding` float array matching the index dimensions.
2. In **MongoDB Atlas → Database → Search & Vector Search → Create Search Index → JSON Editor**, select collection `sicklesathi.guideline_chunks`, name the index `guideline_vector_index`, and paste [`atlas_vector_index.json`](./atlas_vector_index.json).
3. Update `numDimensions` in `atlas_vector_index.json` if your `EMBEDDING_MODEL` outputs a dimension other than `384`.
4. **Tier availability note:** Atlas Vector Search is supported on Atlas Free (`M0`), Flex, and Dedicated tiers. On local standalone MongoDB (`localhost:27017`), `$vectorSearch` is unavailable, so `ml-service/rag/engine.py` automatically falls back to local TF/keyword similarity over `chunks_index.json` without failing.

## Safety Guarantees
- **De-identified input only:** Patient names, IDs, and villages are never sent to the LLM.
- **Strict grounding:** Every returned `chunkId` is validated against the retrieved passages before responding.
- **Short excerpts:** UI citation chips show at most **25 words** plus source name and printed page number.
- **Template fallback:** If retrieval yields no match above the similarity threshold or the LLM is unreachable, a deterministic rule-based template in `en`, `mr`, or `hi` is returned.
- **No override:** RAG never changes risk level, red flags, scores, or tasks.
