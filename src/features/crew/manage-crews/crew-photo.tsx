import { Dialog } from "@base-ui/react/dialog";
import { useHydrated, useRouter } from "@tanstack/react-router";
import { cn } from "cn";
import { Download, ImagePlus, Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button, ButtonAnchor } from "@/src/components/ui/button";
import {
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/src/components/ui/dialog";
import { FormError } from "@/src/components/ui/form-error";
import {
  maxSourcePhotoBytes,
  maxSourcePhotoPixels,
  maxUploadBytes,
} from "@/src/features/crew/crew-photo-limits";
import { PhotoCropEditor } from "@/src/features/crew/manage-crews/photo-crop-editor";

type PhotoProps = {
  crewId: string;
  memberId?: string;
  name: string;
  photoUpdatedAt: number | null;
  readOnly?: boolean;
};

export function CrewPhoto({ crewId, memberId, name, photoUpdatedAt, readOnly }: PhotoProps) {
  const path = memberId ? `/members/${memberId}` : "";
  const endpoint = `/api/crews/${crewId}${path}/photo`;
  const full = `${endpoint}?size=full&v=${photoUpdatedAt}`;
  const image = photoUpdatedAt !== null && (
    <img
      alt={name}
      src={`${endpoint}?v=${photoUpdatedAt}`}
      className={cn("aspect-square rounded-lg object-cover", memberId ? "size-11" : "w-full")}
    />
  );

  if (readOnly) {
    return image ? (
      <Dialog.Root>
        <Dialog.Trigger
          render={<Button variant="ghost" size={memberId ? "icon" : "md"} />}
          className={cn("relative z-10 rounded-lg p-0", memberId ? "size-11" : "w-full")}
          aria-label={`View photo of ${name}`}
        >
          {image}
        </Dialog.Trigger>
        <DialogContent className="max-w-2xl space-y-3 p-4">
          <DialogTitle className="wrap-anywhere">{name}</DialogTitle>
          <FullPhoto src={full} name={name} />
          <DialogFooter>
            <DialogCancel>Close</DialogCancel>
            <ButtonAnchor href={full} download={`${name}.webp`}>
              <Download size={16} aria-hidden="true" />
              Download full resolution
            </ButtonAnchor>
          </DialogFooter>
        </DialogContent>
      </Dialog.Root>
    ) : null;
  }

  return (
    <EditablePhoto name={name} member={!!memberId} endpoint={endpoint} full={full} image={image} />
  );
}

function FullPhoto({ src, name }: { src: string; name: string }) {
  return (
    <img
      src={src}
      alt={name}
      className="mx-auto aspect-square max-h-[65dvh] rounded-lg object-contain"
    />
  );
}

function EditablePhoto({
  name,
  member,
  endpoint,
  full,
  image,
}: {
  name: string;
  member: boolean;
  endpoint: string;
  full: string;
  image: React.ReactNode;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const selection = useRef(0);
  const [checking, setChecking] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<string>();
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (source) return () => URL.revokeObjectURL(source);
  }, [source]);

  const label = member
    ? `${image ? "Manage" : "Add"} photo for ${name}`
    : image
      ? "Manage crew photo"
      : "Select crew photo";

  function close() {
    selection.current++;
    setChecking(false);
    setOpen(false);
    setSource(undefined);
    setConfirmRemoval(false);
    setError("");
  }

  async function save(encode?: () => Promise<Blob>) {
    setSaving(true);
    setError("");
    try {
      let body: Blob | undefined;
      if (encode) {
        try {
          body = await encode();
          if (body.size > maxUploadBytes) {
            setError("Cropped photo exceeds 8 MB. Try another photo.");
            return;
          }
        } catch {
          setError("Could not prepare the photo. Try a different photo.");
          return;
        }
      }
      const response = await fetch(endpoint, body ? { method: "PUT", body } : { method: "DELETE" });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setError(
          result?.message ||
            (response.status === 429
              ? "Too many photo changes. Please wait a minute before trying again."
              : "Could not update the photo. Please try again."),
        );
        return;
      }
      await router.invalidate({ sync: true });
      close();
    } catch {
      setError("Could not update the photo. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  const input = (
    <input
      hidden
      type="file"
      accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
      ref={picker}
      aria-label={`Choose photo for ${name}`}
      onChange={async (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        const current = ++selection.current;
        setOpen(true);
        setChecking(false);
        setError("");
        if (file.size > maxSourcePhotoBytes) {
          setSource(undefined);
          setError("Choose a photo of 20 MB or less.");
        } else if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)) {
          setSource(undefined);
          setError("Choose a JPEG, PNG, WebP or HEIC photo.");
        } else {
          setChecking(true);
          try {
            // Check encoded dimensions before the cropper decodes the full image.
            const { imageSize } = await import("image-size");
            const { width, height } = imageSize(new Uint8Array(await file.arrayBuffer()));
            if (current !== selection.current) return;
            if (width * height > maxSourcePhotoPixels) {
              setSource(undefined);
              setError("Choose a photo of 50 megapixels or less.");
              return;
            }
            setSource(URL.createObjectURL(file));
          } catch {
            if (current !== selection.current) return;
            setSource(undefined);
            setError("Could not read this photo. Try exporting it as a JPEG.");
          } finally {
            if (current === selection.current) setChecking(false);
          }
        }
      }}
    />
  );

  return (
    <>
      {!open && input}
      <Button
        ref={trigger}
        variant="ghost"
        size={member ? "icon" : "md"}
        aria-label={label}
        aria-haspopup="dialog"
        className={cn(
          "relative overflow-hidden rounded-lg bg-slate-100 text-blue-700 hover:bg-slate-200",
          member ? "z-10 size-11" : "min-h-14 w-full p-0",
          !image && "border border-dashed border-slate-300",
        )}
        disabled={!hydrated}
        onClick={() => (image ? setOpen(true) : picker.current?.click())}
      >
        {image || <ImagePlus size={20} aria-hidden="true" />}
        {member && image && (
          <span className="absolute right-0 bottom-0 rounded-tl-md bg-black/75 p-1 text-white">
            <Pencil size={11} aria-hidden="true" />
          </span>
        )}
        {!member &&
          (image ? (
            <span className="absolute right-2 bottom-2 flex items-center gap-2 rounded-full bg-black/75 px-3 py-2 text-xs text-white">
              <Pencil size={14} aria-hidden="true" />
              Manage crew photo
            </span>
          ) : (
            label
          ))}
      </Button>
      <Dialog.Root
        open={open}
        onOpenChange={(next, event) => {
          if (saving) event.cancel();
          else if (!next) close();
        }}
      >
        <DialogContent
          finalFocus={trigger}
          className={cn(
            "space-y-3 p-4 transition-opacity data-ending-style:scale-100 data-starting-style:scale-100",
            image && !source && !confirmRemoval && !checking ? "max-w-2xl" : "max-w-md",
          )}
        >
          {open && input}
          <div>
            <DialogTitle>
              {source
                ? "Crop photo"
                : confirmRemoval
                  ? "Remove photo?"
                  : member
                    ? "Member photo"
                    : "Crew photo"}
            </DialogTitle>
            <DialogDescription className="wrap-anywhere">
              {name} ·{" "}
              {member ? "Private to your crew manager and event staff" : "Public when registered"}
            </DialogDescription>
          </div>
          <FormError message={error} />
          {checking ? (
            <output>Checking photo…</output>
          ) : source ? (
            <PhotoCropEditor
              key={source}
              source={source}
              member={member}
              saving={saving}
              onChoose={() => picker.current?.click()}
              onSave={(encode) => void save(encode)}
            />
          ) : confirmRemoval ? (
            <>
              <p className="text-sm">This will permanently delete the photo.</p>
              <DialogFooter>
                <DialogCancel disabled={saving} />
                <Button variant="destructive" disabled={saving} onClick={() => void save()}>
                  {saving ? "Removing…" : "Confirm removal"}
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              {open && image && <FullPhoto src={full} name={name} />}
              <Button className="min-h-11 w-full" onClick={() => picker.current?.click()}>
                {image ? "Replace photo" : "Choose another photo"}
              </Button>
              <DialogFooter>
                {image && (
                  <Button
                    className="mr-auto"
                    variant="destructiveGhost"
                    onClick={() => {
                      setError("");
                      setConfirmRemoval(true);
                    }}
                  >
                    Remove photo
                  </Button>
                )}
                <DialogCancel />
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog.Root>
    </>
  );
}
