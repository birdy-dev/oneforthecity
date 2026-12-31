import { cn } from "cn";
import { useRef, useState } from "react";
import type { RefObject } from "react";
import Cropper from "react-easy-crop";
import type { Area } from "react-easy-crop";

import { Button } from "@/src/components/ui/button";
import { DialogCancel, DialogFooter } from "@/src/components/ui/dialog";
import { FormError } from "@/src/components/ui/form-error";
import { CrewCheckboxCard } from "@/src/features/crew/crew-fields";
import { crewPhotoSize, minCrewPhotoSize } from "@/src/features/crew/crew-photo-limits";

function encodeCrop(image: HTMLImageElement, area: Area) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = crewPhotoSize;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  context.fillStyle = "white";
  context.fillRect(0, 0, crewPhotoSize, crewPhotoSize);
  context.imageSmoothingQuality = "high";
  context.drawImage(
    image,
    area.x,
    area.y,
    area.width,
    area.height,
    0,
    0,
    crewPhotoSize,
    crewPhotoSize,
  );
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Photo encoding failed"));
      },
      "image/jpeg",
      0.96,
    );
  });
}

export function PhotoCropEditor({
  source,
  member,
  saving,
  onChoose,
  onSave,
}: {
  source: string;
  member: boolean;
  saving: boolean;
  onChoose: () => void;
  onSave: (encode: () => Promise<Blob>) => void;
}) {
  const imageRef = useRef<RefObject<HTMLImageElement> | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area>();
  const [failed, setFailed] = useState(false);
  const [permission, setPermission] = useState(false);
  const size = area && Math.min(area.width, area.height);
  const tooSmall = size !== undefined && size < minCrewPhotoSize;
  const lowQuality = size !== undefined && size < crewPhotoSize;

  return (
    <>
      {failed ? (
        <FormError message="This browser couldn't open that photo. Export it as a JPEG and try again." />
      ) : (
        <>
          <div
            className="relative mx-auto aspect-square w-full max-w-[45dvh] overflow-hidden rounded-lg bg-white"
            inert={saving}
          >
            <Cropper
              image={source}
              setImageRef={(ref) => {
                imageRef.current = ref;
              }}
              mediaProps={{ onError: () => setFailed(true) }}
              cropperProps={{ "aria-label": "Move photo with arrow keys", role: "group" }}
              aspect={1}
              objectFit="cover"
              crop={crop}
              zoom={zoom}
              maxZoom={5}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropAreaChange={(_, pixels) => setArea(pixels)}
            />
          </div>
          <div>
            <p className="text-center text-sm text-slate-600">Drag to move. Pinch to zoom.</p>
            <label className="flex items-center gap-3 text-sm font-medium">
              Zoom
              <input
                type="range"
                className="h-11 min-w-0 flex-1 accent-blue-700"
                min={1}
                max={5}
                step={0.01}
                value={zoom}
                disabled={saving}
                onChange={(event) => setZoom(event.target.valueAsNumber)}
              />
              <span className="tabular-nums">{zoom.toFixed(2)}×</span>
            </label>
            <p
              className={cn(
                "text-sm tabular-nums",
                tooSmall ? "text-red-700" : lowQuality ? "text-amber-800" : "text-emerald-800",
              )}
            >
              {size !== undefined ? `${size} × ${size} px` : "Loading photo…"}
            </p>
            <output className="block text-sm">
              {tooSmall
                ? "Zoom out or choose a larger photo. At least 1080 × 1080 px required."
                : lowQuality
                  ? member
                    ? "May look blurry at full resolution."
                    : "May look blurry on the event screen."
                  : size !== undefined && "Excellent resolution"}
            </output>
          </div>
          {!member && (
            <CrewCheckboxCard
              checked={permission}
              disabled={saving}
              onCheckedChange={setPermission}
            >
              I have permission to share this photo publicly.
            </CrewCheckboxCard>
          )}
        </>
      )}
      <Button
        variant="accentGhost"
        className="min-h-11 w-full"
        disabled={saving}
        onClick={onChoose}
      >
        Choose another photo
      </Button>
      <DialogFooter>
        <DialogCancel disabled={saving} className="min-h-11" />
        <Button
          className="min-h-11"
          disabled={!area || tooSmall || failed || saving || (!member && !permission)}
          aria-busy={saving}
          onClick={() => {
            const image = imageRef.current?.current;
            if (image && area) onSave(() => encodeCrop(image, area));
          }}
        >
          {saving ? "Saving…" : "Save photo"}
        </Button>
      </DialogFooter>
    </>
  );
}
