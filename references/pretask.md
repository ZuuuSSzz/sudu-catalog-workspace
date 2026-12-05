AI Engineer Full time Pretask 
Hey!  Thanks for taking on this pre-task. This is your chance to show us how you think and solve problems. Good luck — we’re excited to see your work!
Submission Method: 📤 Assessment Link (Included in the email)
  If you didn't receive links in the email, use: https://hr.sudu.ai/pretask-submission
  Attachment: 
  - Upload your work to github & provide link
  - Demo video (if applicable)
  
Send us a GitHub repo containing:
- your code, with separate modules for state, tools, agent and services
- requirements.txt
- a README with setup and run instructions
- your write-up
- your demo
this exercise with other candidates, so a public solution spoils it for them.

Deadline: 3 days after receiving this pretask


Pre-task: Product Catalog Research Agent
🎯 Objective: 
Thanks for your interest in working with us. This is the practical exercise we use in place of a live coding round.
Time: aim for one working day. If you go over, stop and write up what you would have done next. We would rather see a finished small thing than an unfinished large one.
Why This Task
It mirrors what the work here actually looks like: agents that deal with real, messy inputs rather than clean API calls. We are more interested in your judgment than in your output volume.
AI assistance is fine. Use whatever tools you normally use. The write-up is where we find out what you understand, so make sure it reflects your own thinking.
What you are given
  Download the starter kit: https://github.com/aseriousco/product-catalog-kit
data/products.json     63 products, 10 categories -- do not edit
catalog/service.py     the catalog backend -- do not edit
eval/queries.json      20 fixed query -> expected product pairs
  CatalogService exposes search, search_async, get_product, list_categories and all_products. Signatures are in the kit's README.
  Treat CatalogService as a third-party API you did not write and cannot patch. Verify that it does what its signature says before you build on it. Question 2 of the write-up asks what you verified and how.
  This page is the task. The kit is only the materials.
1. The Agent
  Build one agent using create_agent from langchain.agents.
  Pin these versions:
langchain==1.0.4
langgraph==1.0.3
  Do not substitute create_react_agent from langgraph.prebuilt — it takes pre_model_hook/post_model_hook and has no middleware parameter, so it cannot satisfy the middleware requirement below.
  Your agent needs:
  - A system prompt that governs tool selection and response behaviour
  - The four tools in section 2
  - State with at least one custom reducer
  - At least one middleware wrapping the model call
  - At least one tool that is genuinely async
2. Tools
[Image]
  Use InjectedState where a tool needs to read state. Tools return either Dict[str, Any] or a LangGraph Command.
  Every tool result must fit in 2,000 characters. Some catalog rows exceed that on their own. Decide what to drop, and say why in the write-up
3. Hybrid Search
  search_products must combine two strategies and merge them into one ranking:
  1. Semantic — embeddings, or a local approach such as TF-IDF or sentence-transformers. Your choice.
  2. Keyword — substring or regex matching on names and codes.
  Design your own scoring formula. It should account for the relative weight of semantic against keyword, a bonus for an exact match, a bonus when both strategies find the same product, and a confidence threshold that decides auto-select against asking the user.
  There is no single right answer here. We want to see your reasoning.
  Return behaviour:
  - one high-confidence result → auto-select and update state
  - several results below your threshold → return the top 5 with status: "needs_clarification"
  - no results → a friendly message suggesting alternatives

4. State, reducer, and the clarification flow
class AgentState(TypedDict):
    messages: Annotated[list, add_messages]
    selected_product: Optional[Dict[str, Any]]
    shortlist: Annotated[Optional[List[Dict]], add_shortlist_items]
  add_shortlist_items must append new items, sum quantities when an item with the same id is already present, and support a replace signal that clears and resets the list.
  When search_products returns needs_clarification, the tool owns the question. The agent presents the choices the tool returned, the user picks one, the agent calls get_product_details. The agent must not invent follow-up questions of its own on top of what the tool asked.
  Handle at least two error cases gracefully. Product not found and invalid quantity are the obvious ones.
5. Measure it
  eval/queries.json holds 20 query → expected-product pairs.
  Run your search_products against all 20 and report top-1 accuracy before and after one tuning change to your scoring formula — a weight, a threshold, anything.
  Report the names of the queries that fail, not just the totals. Two runs that both score 12/20 can be failing completely different queries, and a total hides that. We care far more that you can tell those two runs apart than we care about your final number.
  For reference, the plain keyword ranking already inside CatalogService scores 10/20. You are not required to beat it. You are required to know whether you did.
6. Write-up
  One to two pages. No architecture diagram.
  1. How your scoring formula works — the weights and thresholds you chose, why, and the trade-off you accepted. When would auto-select go wrong?
  2. What you verified about CatalogService before building on it, and how. If you found something wrong with it, say what, and how you found it.
  3. Your eval numbers — before and after, with the failing query names.
  4. What stops the agent calling add_to_shortlist with a product_id it invented rather than one that search actually returned? If nothing stops it, say so. We are more interested in whether you can see the hole than in whether you plugged it.
  5. One thing you would improve with more time.
7. Demo
  Three short recordings or transcripts:
  - an ambiguous search: multiple matches → clarification → selection
  - state across turns: add items over several messages, then view the shortlist with quantities merged
  - one error case, handled gracefully
Bonus, pick at most one
  - Progressive disclosure — the agent starts with a short catalog summary and loads full category detail on demand through a load_category_info tool
  - Batch operations — "add 5 of A and 3 of B" in one turn, with the reducer merging quantities correctly