"""Streamlit chat UI for the product catalog agent."""

from __future__ import annotations

import asyncio
import re
import uuid
from typing import Any, Dict, List

import streamlit as st

from agent import build_agent
from app.config import settings

st.set_page_config(
    page_title="Product Catalog Assistant",
    page_icon="🛒",
    layout="wide",
    initial_sidebar_state="expanded",
)

st.markdown(
    """
    <style>
      .block-container { padding-top: 1.4rem; }
      .hero {
        background: linear-gradient(120deg, #0f172a 0%, #1e3a5f 55%, #0f766e 100%);
        color: #f8fafc; padding: 1.2rem 1.4rem; border-radius: 14px;
        margin-bottom: 1rem;
      }
      .hero h1 { margin: 0 0 .25rem 0; font-size: 1.55rem; }
      .hero p { margin: 0; opacity: .85; font-size: .93rem; }
      .product-card {
        border: 1px solid rgba(148,163,184,.35); border-radius: 12px;
        padding: .8rem .9rem; margin: .35rem 0; background: rgba(15,23,42,.04);
      }
      .product-card .name { font-weight: 700; font-size: 1rem; }
      .product-card .meta { opacity: .75; font-size: .82rem; }
      .pill {
        display: inline-block; padding: .12rem .5rem; border-radius: 999px;
        background: rgba(13,148,136,.15); color: #0f766e; font-size: .75rem;
        font-weight: 600; margin-right: .3rem;
      }
    </style>
    """,
    unsafe_allow_html=True,
)

st.markdown(
    """
    <div class="hero">
      <h1>Product Catalog Assistant</h1>
      <p>Hybrid semantic + keyword search · clarification loop · shortlist with merged quantities</p>
    </div>
    """,
    unsafe_allow_html=True,
)


@st.cache_resource(show_spinner=False)
def get_agent():
    return build_agent()


def new_thread() -> str:
    return str(uuid.uuid4())


if "thread_id" not in st.session_state:
    st.session_state.thread_id = new_thread()
if "messages" not in st.session_state:
    st.session_state.messages: List[Dict[str, str]] = []
if "pending" not in st.session_state:
    st.session_state.pending = None

try:
    agent = get_agent()
except Exception as exc:  # no key or model setup problem
    st.error(str(exc))
    st.info(
        "Copy `.env.example` to `.env`, set `DEEPSEEK_API_KEY`, then restart Streamlit. "
        "The key is never sent to the browser or committed to git."
    )
    st.stop()

config = {"configurable": {"thread_id": st.session_state.thread_id}}


def snapshot() -> Dict[str, Any]:
    try:
        return dict(agent.get_state(config).values or {})
    except Exception:
        return {}


def run_turn(prompt: str) -> str:
    result = asyncio.run(
        agent.ainvoke({"messages": [{"role": "user", "content": prompt}]}, config=config)
    )
    messages = result.get("messages", [])
    for message in reversed(messages):
        content = getattr(message, "content", None)
        if getattr(message, "type", "") == "ai" and content:
            return str(content)
    return "I could not produce a response. Please try again."


def render_product(product: Dict[str, Any] | None) -> None:
    if not product:
        st.caption("No product selected yet.")
        return
    price = product.get("price")
    price_text = "Price on request" if price is None else f"{product.get('currency', 'MYR')} {price:g}"
    stock = product.get("stock")
    stock_text = "unknown" if stock is None else f"{stock:,}"
    st.markdown(
        f"""
        <div class="product-card">
          <div class="name">{product.get('name')}</div>
          <div class="meta">{product.get('id')} · {product.get('code')}</div>
          <div style="margin-top:.35rem">
            <span class="pill">{price_text}</span>
            <span class="pill">per {product.get('uom', 'unit')}</span>
            <span class="pill">stock {stock_text}</span>
          </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_shortlist(items: List[Dict[str, Any]]) -> None:
    if not items:
        st.caption("Shortlist is empty.")
        return
    rows = []
    total = 0.0
    for item in items:
        quantity = int(item.get("quantity", 1))
        price = item.get("price")
        line_total = float(price) * quantity if isinstance(price, (int, float)) else None
        if line_total is not None:
            total += line_total
        rows.append(
            {
                "Product": item.get("name"),
                "ID": item.get("id"),
                "Qty": quantity,
                "Unit": item.get("uom"),
                "Line total (MYR)": round(line_total, 2) if line_total is not None else "—",
            }
        )
    st.dataframe(rows, use_container_width=True, hide_index=True)
    st.markdown(f"**Total: MYR {total:,.2f}**")


state = snapshot()
selected = state.get("selected_product")
shortlist = state.get("shortlist") or []

with st.sidebar:
    st.subheader("Selected product")
    render_product(selected)
    st.divider()
    st.subheader("Shortlist")
    render_shortlist(shortlist)
    st.divider()
    if st.button("Clear shortlist", use_container_width=True):
        st.session_state.pending = "clear the shortlist"
        st.rerun()
    if st.button("New conversation", use_container_width=True):
        st.session_state.thread_id = new_thread()
        st.session_state.messages = []
        st.session_state.pending = None
        st.rerun()
    st.caption(f"Model: {settings.deepseek_model} · embeddings: {settings.embedding_model}")

for index, message in enumerate(st.session_state.messages):
    with st.chat_message(message["role"]):
        st.markdown(message["content"])
        if message["role"] == "assistant" and index == len(st.session_state.messages) - 1:
            options = re.findall(r"^\s*(\d+)\.\s+(.+)$", message["content"], flags=re.MULTILINE)
            if options:
                columns = st.columns(min(len(options), 3))
                for position, (number, label) in enumerate(options):
                    if columns[position % len(columns)].button(
                        f"{number}. {label[:38]}",
                        key=f"option-{number}-{label[:20]}",
                        use_container_width=True,
                    ):
                        st.session_state.pending = number
                        st.rerun()

prompt = st.chat_input("Ask for a product, a code, or a category…")
if st.session_state.pending and not prompt:
    prompt = st.session_state.pending
    st.session_state.pending = None

if prompt:
    st.session_state.messages.append({"role": "user", "content": prompt})
    with st.chat_message("user"):
        st.markdown(prompt)
    with st.chat_message("assistant"):
        with st.spinner("Searching the catalog…"):
            try:
                answer = run_turn(prompt)
            except Exception as exc:
                answer = f"Sorry — the model call failed: `{exc}`. Check the API key and try again."
                st.error(answer)
            else:
                st.markdown(answer)
    st.session_state.messages.append({"role": "assistant", "content": answer})
    st.rerun()
