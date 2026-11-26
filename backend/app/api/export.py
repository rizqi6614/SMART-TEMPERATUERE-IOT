from fastapi import APIRouter, Depends, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import desc
from datetime import datetime
import io
import csv
from openpyxl import Workbook
from app.database.session import get_db
from app.models.reading import TemperatureReading

router = APIRouter(prefix="/export", tags=["Export"])

@router.get("/csv")
def export_csv(
    start_time: str = Query(None),
    end_time: str = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(TemperatureReading)
    if start_time:
        try:
            query = query.filter(TemperatureReading.timestamp >= datetime.fromisoformat(start_time))
        except Exception:
            pass
    if end_time:
        try:
            query = query.filter(TemperatureReading.timestamp <= datetime.fromisoformat(end_time))
        except Exception:
            pass

    readings = query.order_by(desc(TemperatureReading.timestamp)).limit(2000).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["No", "Device ID", "Timestamp (UTC)", "Waktu (WIB)", "Suhu (C)", "Status", "Status Sensor", "Delta", "Tren"])

    for idx, r in enumerate(readings, 1):
        wib_time = (r.timestamp.strftime("%Y-%m-%d %H:%M:%S"))
        writer.writerow([
            idx,
            r.device_id,
            r.timestamp.isoformat(),
            wib_time,
            r.temperature,
            r.status,
            r.sensor_status,
            r.delta,
            r.trend
        ])

    output.seek(0)
    filename = f"laporan_suhu_insinerator_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.csv"
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/excel")
def export_excel(
    start_time: str = Query(None),
    end_time: str = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(TemperatureReading)
    if start_time:
        try:
            query = query.filter(TemperatureReading.timestamp >= datetime.fromisoformat(start_time))
        except Exception:
            pass
    if end_time:
        try:
            query = query.filter(TemperatureReading.timestamp <= datetime.fromisoformat(end_time))
        except Exception:
            pass

    readings = query.order_by(desc(TemperatureReading.timestamp)).limit(2000).all()

    wb = Workbook()
    ws = wb.active
    ws.title = "Data Suhu Insinerator"
    ws.append([
        "No",
        "Device ID",
        "Waktu & Tanggal (WIB)",
        "Suhu (°C)",
        "Status Operasional",
        "Kesehatan Sensor",
        "Perubahan (°C)",
        "Tren",
        "Sensor",
        "Modul",
    ])
    for idx, r in enumerate(readings, 1):
        ws.append([
            idx,
            r.device_id,
            r.timestamp.strftime("%d-%m-%Y %H:%M:%S"),
            r.temperature,
            r.status,
            r.sensor_status,
            r.delta,
            r.trend,
            r.sensor,
            r.module,
        ])

    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    filename = f"laporan_suhu_insinerator_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

