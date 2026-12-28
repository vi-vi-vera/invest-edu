from .db import get_connection

NO_DATA = "暂无数据"

def retrieve_summaries(limit: int = 3) -> list[dict]:
    conn = get_connection()
    rows = conn.execute(
        """SELECT c.chunk_id, c.source_type, c.source_id, c.source AS citation,
                  s.summary_text, s.source AS data_source, s.collected_at, s.caliber
            FROM content_chunks c
            JOIN content_summaries s ON c.source_id = s.summary_id
           WHERE c.source_type = 'summary' AND s.status = 'success'
           ORDER BY c.chunk_id LIMIT ?""",
        (limit,),
    ).fetchall()
    conn.close()
    return [dict(row) for row in rows]

def retrieve_quotes(limit: int = 3) -> list[dict]:
    conn = get_connection()
    rows = conn.execute(
        """SELECT source, collected_at, caliber FROM daily_quotes
           ORDER BY id DESC LIMIT ?""",
        (limit,),
    ).fetchall()
    conn.close()
    return [dict(row) for row in rows]


def retrieve_course(limit: int = 3) -> list[dict]:
    conn = get_connection()
    rows = conn.execute(
        """SELECT course_id, step_id, source FROM course_steps
           ORDER BY course_id, step_id LIMIT ?""",
        (limit,),
    ).fetchall()
    conn.close()
    return [dict(row) for row in rows]


def retrieve(limit: int = 3) -> dict:
    summaries = retrieve_summaries(limit)
    quotes = retrieve_quotes(limit)
    courses = retrieve_course(limit)
    citations = [row["citation"] for row in summaries]
    citations += [row["source"] or "课程出处" for row in courses]
    found = bool(summaries or quotes or courses)
    return {
        "found": found,
        "summaries": summaries,
        "quotes": quotes,
        "courses": courses,
        "citations": citations,
        "note": "" if found else f"{NO_DATA}：自有存储与课程出处暂无可引用记录",
    }