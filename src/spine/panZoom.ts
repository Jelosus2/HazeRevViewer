export const MIN_ZOOM = 1;
export const MAX_ZOOM = 8;
export const ZOOM_STEP = 1.25;

const DRAG_THRESHOLD = 6;
const WHEEL_SPEED = 0.0015;
const LINE_HEIGHT = 16;

interface Point {
    x: number;
    y: number;
}

export interface PanZoom {
    readonly zoom: number;
    readonly x: number;
    readonly y: number;
    readonly dragged: boolean;
    zoomBy: (factor: number, at?: Point) => void;
    reset: () => void;
    clamp: () => void;
    dispose: () => void;
}

export function createPanZoom(element: HTMLElement, frame: () => Point, onChange: () => void): PanZoom {
    const pointers = new Map<number, Point>();

    let zoom = 1;
    let x = 0;
    let y = 0;
    let dragged = false;
    let start: Point = { x: 0, y: 0 };

    function toLocal(event: MouseEvent): Point {
        const rect = element.getBoundingClientRect();

        return {
            x: event.clientX - rect.left - rect.width / 2,
            y: event.clientY - rect.top - rect.height / 2
        };
    }

    function clamp() {
        const size = frame();
        const limitX = size.x * (zoom - 1) / 2;
        const limitY = size.y * (zoom - 1) / 2;

        x = Math.min(Math.max(x, -limitX), limitX);
        y = Math.min(Math.max(y, -limitY), limitY);

        onChange();
    }

    function zoomBy(factor: number, at: Point = { x: 0, y: 0 }) {
        const next = Math.min(Math.max(zoom * factor, MIN_ZOOM), MAX_ZOOM);
        const ratio = next / zoom;

        x = at.x - (at.x - x) * ratio;
        y = at.y - (at.y - y) * ratio;
        zoom = next;

        clamp();
    }

    function reset() {
        zoom = 1;
        x = 0;
        y = 0;

        clamp();
    }

    function onPointerDown(event: PointerEvent) {
        if (event.pointerType === "mouse" && event.button !== 0)
            return;

        if (event.isPrimary)
            pointers.clear();

        const point = toLocal(event);

        if (!pointers.size)
        {
            dragged = false;
            start = point;
        }

        pointers.set(event.pointerId, point);
    }

    function onPointerMove(event: PointerEvent) {
        const previous = pointers.get(event.pointerId);
        if (!previous)
            return;

        const current = toLocal(event);
        pointers.set(event.pointerId, current);

        if (pointers.size === 1)
        {
            if (!dragged && Math.hypot(current.x - start.x, current.y - start.y) > DRAG_THRESHOLD)
                dragged = true;

            if (dragged)
            {
                x += current.x - previous.x;
                y += current.y - previous.y;

                clamp();
            }

            return;
        }

        const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
        if (!other)
            return;

        const before = Math.hypot(previous.x - other.x, previous.y - other.y);
        const after = Math.hypot(current.x - other.x, current.y - other.y);
        const center = { x: (current.x + other.x) / 2, y: (current.y + other.y) / 2 };

        dragged = true;
        x += (current.x - previous.x) / 2;
        y += (current.y - previous.y) / 2;

        if (before > 0)
            zoomBy(after / before, center);
        else
            clamp();
    }

    function onPointerUp(event: PointerEvent) {
        pointers.delete(event.pointerId);
    }

    function onWheel(event: WheelEvent) {
        event.preventDefault();

        const delta = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * LINE_HEIGHT : event.deltaY;
        zoomBy(Math.exp(-delta * WHEEL_SPEED), toLocal(event));
    }

    element.addEventListener("pointerdown", onPointerDown);
    element.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    return {
        get zoom() {
            return zoom;
        },
        get x() {
            return x;
        },
        get y() {
            return y;
        },
        get dragged() {
            return dragged;
        },
        zoomBy,
        reset,
        clamp,
        dispose() {
            element.removeEventListener("pointerdown", onPointerDown);
            element.removeEventListener("wheel", onWheel);
            window.removeEventListener("pointermove", onPointerMove);
            window.removeEventListener("pointerup", onPointerUp);
            window.removeEventListener("pointercancel", onPointerUp);
        }
    };
}
