from databricks.sdk import WorkspaceClient
from databricks.sdk.service.sql import StatementState, Disposition, Format


def get_workspace_client(host: str, token: str) -> WorkspaceClient:
    """Create a WorkspaceClient from host and token."""
    return WorkspaceClient(
        host=f"https://{host}" if not host.startswith("https://") else host,
        token=token
    )


def execute_sql(
    client: WorkspaceClient,
    warehouse_id: str,
    statement: str,
    catalog: str = "hive_metastore",
    schema: str | None = None,
    timeout_seconds: int = 120
) -> list[list]:
    """Execute SQL and return rows as list of lists. Returns empty list on no results."""
    from databricks.sdk.service.sql import ExecuteStatementRequest, WaitTimeout, Disposition, Format

    response = client.statement_execution.execute_statement(
        warehouse_id=warehouse_id,
        statement=statement,
        catalog=catalog,
        schema=schema,
        wait_timeout=f"{timeout_seconds}s",
        disposition=Disposition.INLINE,
        format=Format.JSON_ARRAY,
    )

    if response.status and response.status.state == StatementState.FAILED:
        error_msg = response.status.error.message if response.status.error else "Unknown error"
        raise Exception(f"SQL execution failed: {error_msg}")

    if response.result and response.result.data_array:
        return response.result.data_array
    return []
