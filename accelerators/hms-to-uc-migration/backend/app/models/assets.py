from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class TableType(str, Enum):
    MANAGED = "MANAGED"
    EXTERNAL = "EXTERNAL"
    VIEW = "VIEW"


class TableFormat(str, Enum):
    DELTA = "DELTA"
    PARQUET = "PARQUET"
    ORC = "ORC"
    CSV = "CSV"
    JSON = "JSON"
    AVRO = "AVRO"
    OTHER = "OTHER"


class HMSDatabase(BaseModel):
    name: str = Field(..., description="Database name in Hive Metastore")
    table_count: int = Field(default=0, description="Number of tables in this database")
    view_count: int = Field(default=0, description="Number of views in this database")
    function_count: int = Field(default=0, description="Number of user-defined functions in this database")


class HMSTable(BaseModel):
    database: str = Field(..., description="Parent database name")
    name: str = Field(..., description="Table name")
    table_type: TableType = Field(..., description="Type of the table: MANAGED, EXTERNAL, or VIEW")
    data_format: TableFormat = Field(..., description="Data format of the table")
    location: Optional[str] = Field(default=None, description="HDFS/cloud storage path for EXTERNAL tables")
    is_partitioned: bool = Field(default=False, description="Whether the table has partition columns")
    partition_columns: list[str] = Field(default_factory=list, description="List of partition column names")
    row_count: Optional[int] = Field(default=None, description="Approximate row count if available")
    size_bytes: Optional[int] = Field(default=None, description="Approximate table size in bytes if available")


class HMSView(BaseModel):
    database: str = Field(..., description="Parent database name")
    name: str = Field(..., description="View name")
    definition: Optional[str] = Field(default=None, description="SQL definition of the view")


class HMSFunction(BaseModel):
    database: str = Field(..., description="Parent database name")
    name: str = Field(..., description="Function name")
    class_name: Optional[str] = Field(default=None, description="JVM class name for the UDF implementation")


class DiscoveryResult(BaseModel):
    databases: list[HMSDatabase] = Field(default_factory=list, description="All discovered databases")
    tables: list[HMSTable] = Field(default_factory=list, description="All discovered tables")
    views: list[HMSView] = Field(default_factory=list, description="All discovered views")
    functions: list[HMSFunction] = Field(default_factory=list, description="All discovered user-defined functions")
