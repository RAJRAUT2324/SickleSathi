# SickleSathi Clinical Knowledge Sources (`docs/knowledge/`)

Only legally permitted official government guidelines and open clinical documents may be stored in this folder and ingested by `ml-service/rag/ingest.py`.

## Included Sources
1. **NHLBI Evidence-Based Management of Sickle Cell Disease: Expert Panel Report, 2014**
   - Publisher: U.S. Department of Health and Human Services, National Institutes of Health, National Heart, Lung, and Blood Institute (public domain U.S. government publication).
   - File: `nhlbi_scd_2014_key_excerpts.txt` (curated short factual excerpts with exact printed report page numbers).
   - Usage in UI: Short excerpts (max 25 words) with source title and printed page citation chips only.

## Rules
- Do not add copyrighted textbooks or restricted PDFs without documented legal permission.
- Do not add patient-identifiable data to this folder.
- Every excerpt cited in `POST /rag/explain` must match a verified `chunkId` stored in `guideline_chunks`.
