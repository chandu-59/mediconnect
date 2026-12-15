import React, { useEffect, useRef, useState } from "react"

const WIDTH = 800
const HEIGHT = 400

export default function ScribblePad({ canvasRef, onChange }) {
  const drawing = useRef(false)
  const last = useRef(null)
  const history = useRef([])
  const [hasInk, setHasInk] = useState(false)

  useEffect(() => {
    const ctx = canvasRef.current.getContext("2d")
    ctx.fillStyle = "#ffffff"
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    ctx.lineWidth = 2
    ctx.lineCap = "round"
    ctx.lineJoin = "round"
    ctx.strokeStyle = "#111111"
  }, [canvasRef])

  function updateInk(value) {
    setHasInk(value)
    onChange?.(value)
  }

  function toCanvasPoint(e) {
    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    }
  }

  function handlePointerDown(e) {
    const canvas = canvasRef.current
    const ctx = canvas.getContext("2d")
    history.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height))
    canvas.setPointerCapture(e.pointerId)
    drawing.current = true
    last.current = toCanvasPoint(e)
  }

  function handlePointerMove(e) {
    if (!drawing.current) return
    const ctx = canvasRef.current.getContext("2d")
    const point = toCanvasPoint(e)
    ctx.beginPath()
    ctx.moveTo(last.current.x, last.current.y)
    ctx.lineTo(point.x, point.y)
    ctx.stroke()
    last.current = point
  }

  function handlePointerUp() {
    if (!drawing.current) return
    drawing.current = false
    updateInk(true)
  }

  function handleUndo() {
    const snapshot = history.current.pop()
    if (!snapshot) return
    canvasRef.current.getContext("2d").putImageData(snapshot, 0, 0)
    updateInk(history.current.length > 0)
  }

  function handleClear() {
    const ctx = canvasRef.current.getContext("2d")
    ctx.fillStyle = "#ffffff"
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    ctx.fillStyle = "#111111"
    history.current = []
    updateInk(false)
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <canvas
        ref={canvasRef}
        width={WIDTH}
        height={HEIGHT}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          width: "100%",
          height: "auto",
          aspectRatio: `${WIDTH} / ${HEIGHT}`,
          border: "1px solid #ccc",
          borderRadius: 6,
          touchAction: "none",
          cursor: "crosshair",
          background: "#fff",
        }}
      />
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <button type="button" className="btn" onClick={handleUndo} disabled={!hasInk}>
          Undo
        </button>
        <button type="button" className="btn" onClick={handleClear} disabled={!hasInk}>
          Clear
        </button>
        <span style={{ color: "#888", fontSize: 13 }}>
          {hasInk ? "Scribble captured" : "Draw your notes with a stylus, touch, or mouse"}
        </span>
      </div>
    </div>
  )
}
