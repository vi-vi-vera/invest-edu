import json

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from ..core.db import get_connection
from ..core.security import current_account
from ..core.utils import now_text
from ..collection.engine import run_workflow


router = APIRouter()

class WorkflowCreate(BaseModel):
    name: str
    trigger_type: str = "manual"
    nodes: list[dict] = []

@router.get("/collection/workflows")
def list_workflows(request: Request):
    current_account(request)
    conn = get_connection()
    rows = conn.execute(
        """SELECT id, name, definition_json, trigger_type, enabled, created_at, updated_at
           FROM workflow_definitions ORDER BY id"""
    ).fetchall()
    conn.close()
    return [dict(row) for row in rows]

@router.post("/collection/workflows")
def create_workflow(body: WorkflowCreate, request: Request):
    current_account(request)
    name = body.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="流程名不能为空")
    conn = get_connection()
    if conn.execute("SELECT 1 FROM workflow_definitions WHERE name = ?", (name,)).fetchone():
        conn.close()
        raise HTTPException(status_code=400, detail="流程名已存在")
    created = now_text()
    cursor = conn.execute(
        """INSERT INTO workflow_definitions
           (name, definition_json, trigger_type, enabled, created_at, updated_at)
           VALUES (?, ?, ?, 1, ?, ?)""",
        (
            name,
            json.dumps({"nodes": body.nodes}, ensure_ascii=False),
            body.trigger_type,
            created,
            created,
        ),
    )
    workflow_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return {"id": workflow_id, "name": name}

@router.get("/collection/runs")
def list_runs(request: Request, workflow_id: int | None = None, limit: int = 20):
    current_account(request)
    limit = min(max(limit, 1), 100)
    conn = get_connection()
    if workflow_id is None:
        rows = conn.execute(
            """SELECT id, workflow_id, status, trigger_type, started_at, finished_at, failure_reason
               FROM workflow_runs ORDER BY id DESC LIMIT ?""",
            (limit,),
        ).fetchall()
    else:
        rows = conn.execute(
            """SELECT id, workflow_id, status, trigger_type, started_at, finished_at, failure_reason
               FROM workflow_runs WHERE workflow_id = ? ORDER BY id DESC LIMIT ?""",
            (workflow_id, limit),
        ).fetchall()
    conn.close()
    return [dict(row) for row in rows]

@router.get("/collection/runs/{run_id}/steps")
def list_steps(run_id: int, request: Request):
    current_account(request)
    conn = get_connection()
    rows = conn.execute(
        """SELECT id, run_id, step_index, node_type, node_name, status,
                  provider, failure_reason, started_at, finished_at
           FROM workflow_run_steps WHERE run_id = ? ORDER BY step_index""",
        (run_id,),
    ).fetchall()
    conn.close()
    return [dict(row) for row in rows]

@router.get("/collection/runs/{run_id}/snapshots")
def list_snapshots(run_id: int, request: Request):
    current_account(request)
    conn = get_connection()
    rows = conn.execute(
        """SELECT id, run_id, code, rows_total, inserted, updated, unchanged,
                  last_trade_date, source, caliber, created_at
           FROM collection_snapshots WHERE run_id = ? ORDER BY code""",
        (run_id,),
    ).fetchall()
    conn.close()
    return [dict(row) for row in rows]

@router.post("/collection/workflows/{workflow_id}/run")
def run_workflow_once(workflow_id: int, request: Request):
    current_account(request)
    try:
        run_id = run_workflow(workflow_id, trigger_type="manual")
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"run_id": run_id}

TRIGGER_TYPES = {"manual", "schedule", "subscription"}


class WorkflowUpdate(BaseModel):
    name: str
    trigger_type: str = "manual"
    nodes: list[dict] = []
    enabled: int | None = None


@router.put("/collection/workflows/{workflow_id}")
def update_workflow(workflow_id: int, body: WorkflowUpdate, request: Request):
    current_account(request)
    name = body.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="流程名不能为空")
    if body.trigger_type not in TRIGGER_TYPES:
        raise HTTPException(status_code=400, detail="触发方式不支持")
    if body.enabled is not None and body.enabled not in (0, 1):
        raise HTTPException(status_code=400, detail="启用状态只能为 0 或 1")
    conn = get_connection()
    if conn.execute("SELECT 1 FROM workflow_definitions WHERE id = ?", (workflow_id,)).fetchone() is None:
        conn.close()
        raise HTTPException(status_code=404, detail="流程不存在")
    if conn.execute("SELECT 1 FROM workflow_definitions WHERE name = ? AND id <> ?", (name, workflow_id)).fetchone():
        conn.close()
        raise HTTPException(status_code=400, detail="流程名已存在")
    conn.execute(
        """UPDATE workflow_definitions
           SET name = ?, definition_json = ?, trigger_type = ?,
               enabled = COALESCE(?, enabled), updated_at = ?
           WHERE id = ?""",
        (
            name,
            json.dumps({"nodes": body.nodes}, ensure_ascii=False),
            body.trigger_type,
            body.enabled,
            now_text(),
            workflow_id,
        ),
    )
    conn.commit()
    conn.close()
    return {"id": workflow_id, "name": name}


class WorkflowEnabledUpdate(BaseModel):
    enabled: int


@router.put("/collection/workflows/{workflow_id}/enabled")
def set_workflow_enabled(workflow_id: int, body: WorkflowEnabledUpdate, request: Request):
    current_account(request)
    if body.enabled not in (0, 1):
        raise HTTPException(status_code=400, detail="启用状态只能为 0 或 1")
    conn = get_connection()
    if conn.execute("SELECT 1 FROM workflow_definitions WHERE id = ?", (workflow_id,)).fetchone() is None:
        conn.close()
        raise HTTPException(status_code=404, detail="流程不存在")
    conn.execute(
        "UPDATE workflow_definitions SET enabled = ?, updated_at = ? WHERE id = ?",
        (body.enabled, now_text(), workflow_id),
    )
    conn.commit()
    conn.close()
    return {"id": workflow_id, "enabled": body.enabled}
