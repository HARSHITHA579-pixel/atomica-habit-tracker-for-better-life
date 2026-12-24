"""Aura's language layer. Swap providers with env vars only (LLM_PROVIDER=mock|openai).

The same code talks to Ollama, vLLM, or Hugging Face's router: they all speak the OpenAI chat API.
If the model fails (down, slow, bad key) we fall back to MockProvider so the app never breaks.
"""
import logging
import re

from app.services.ai.context import system_prompt

log = logging.getLogger("atomica.ai")
_THINK_RE = re.compile(r"<think>.*?</think>", re.DOTALL | re.IGNORECASE)


class MockProvider:
    name = "mock"

    def generate(self, ctx: dict, history: list[dict], user_text: str) -> str:
        t = user_text.lower()
        name = ctx["firstName"]
        structured = ctx["tone"] == "structured"
        energy = ctx["energy"]["score"] if ctx["energy"] else None
        done = [h for h in ctx["habits"] if h["completed"]]
        todo = [h for h in ctx["habits"] if not h["completed"]]
        goal = ctx["goals"][0] if ctx["goals"] else None

        if "my day" in t or "understand" in t:
            if structured:
                return (f"Today, {name}: {len(done)}/{len(ctx['habits'])} habits done"
                        + (f", estimated energy {energy}/100." if energy is not None else ".")
                        + (f" Next: {todo[0]['title']}." if todo else " Everything planned is done."))
            return (f"Looking at today, {name}, you've completed {len(done)} of {len(ctx['habits'])} habits"
                    + (f" and your estimated energy is {energy}/100." if energy is not None else ".")
                    + (f" One gentle next step: {todo[0]['title']}." if todo else " That's a great place to rest."))
        if "improve" in t or "tomorrow" in t:
            if todo:
                return (f"Pick just one change, {name}: tomorrow, do the 2-minute version of '{todo[0]['title']}'. "
                        "Small and repeatable beats big and rare.")
            return "You covered your habits today. Tomorrow, protect that same routine and add nothing new."
        if "energy" in t:
            if energy is None:
                return "I can't see your energy data right now. Turn on energy memory in Settings if you'd like me to."
            return (f"Your estimated energy is {energy}/100. It's an illustrative estimate from your habits and "
                    "check-ins, not a medical measurement. A short walk or a 5-minute reset usually helps most.")
        if any(w in t for w in ("tired", "stress", "anxious", "overwhelm", "sad")):
            return (f"That sounds heavy, {name}. Let's keep today small: one slow breath cycle, a glass of water, "
                    "then the easiest habit on your list. If this feeling lasts, talking to someone you trust can really help.")
        if goal:
            return f"I'm here, {name}. Your goal is '{goal}'. What's one small thing that would move it forward today?"
        return f"I'm here, {name}. Tell me how today is going, or ask me to look at your day."


class OpenAICompatProvider:
    name = "openai"

    def __init__(self, base_url: str, api_key: str, model: str, timeout: float, max_tokens: int):
        self.base_url, self.api_key, self.model = base_url.rstrip("/"), api_key, model
        self.timeout, self.max_tokens = timeout, max_tokens

    def generate(self, ctx: dict, history: list[dict], user_text: str) -> str:
        import httpx  # imported lazily so mock mode needs nothing extra

        messages = [{"role": "system", "content": system_prompt(ctx)}]
        for m in history[-8:]:
            messages.append({"role": "assistant" if m["sender"] == "companion" else "user", "content": m["text"][:1000]})
        messages.append({"role": "user", "content": user_text})
        headers = {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}
        last_exc: Exception | None = None
        for _ in range(2):  # one retry
            try:
                resp = httpx.post(
                    f"{self.base_url}/chat/completions",
                    json={"model": self.model, "messages": messages, "max_tokens": self.max_tokens, "temperature": 0.6},
                    headers=headers, timeout=self.timeout,
                )
                resp.raise_for_status()
                text = resp.json()["choices"][0]["message"]["content"] or ""
                text = _THINK_RE.sub("", text).strip()
                if text:
                    return text[:2000]
                raise ValueError("empty model reply")
            except Exception as exc:  # noqa: BLE001
                last_exc = exc
        raise RuntimeError(f"LLM call failed: {last_exc}")


def get_provider():
    from app.core.config import get_settings

    s = get_settings()
    if s.llm_provider == "openai" and s.llm_base_url and s.llm_model:
        return OpenAICompatProvider(s.llm_base_url, s.llm_api_key, s.llm_model, s.llm_timeout_s, s.llm_max_tokens)
    return MockProvider()


def generate_reply(ctx: dict, history: list[dict], user_text: str, provider=None) -> tuple[str, str]:
    """Returns (text, provider_name_used). Never raises."""
    provider = provider or get_provider()
    try:
        return provider.generate(ctx, history, user_text), provider.name
    except Exception:  # noqa: BLE001
        log.exception("LLM provider failed; falling back to mock")
        return MockProvider().generate(ctx, history, user_text), "mock-fallback"
