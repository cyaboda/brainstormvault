import { useEffect, useRef, useState } from "react";
import type { ArtworkAsset } from "./model";

const formats = ["image/jpeg", "image/png", "image/webp"];
const limit = 10 * 1024 * 1024;

export default function Artwork({
  id, media, disabled, change, uploaded, uploading,
}: {
  id?: string;
  media: ArtworkAsset[];
  disabled: boolean;
  change: (id?: string) => void;
  uploaded: (asset: ArtworkAsset) => void;
  uploading: (value: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<XMLHttpRequest>(null);
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [dimensions, setDimensions] = useState<{ id: string; width: number; height: number }>();
  const asset = media.find((entry) => entry.id === id);
  const blocked = disabled || progress !== null;

  useEffect(() => () => request.current?.abort(), []);

  function upload(file?: File) {
    if (!file || disabled || request.current) return;
    if (!formats.includes(file.type) || !file.size || file.size > limit) {
      setMessage("Choose a JPEG, PNG or WebP image up to 10 MB.");
      return;
    }
    const body = new FormData();
    body.append("file", file);
    const xhr = new XMLHttpRequest();
    request.current = xhr;
    xhr.open("POST", "/asterone/api?action=artwork");
    xhr.setRequestHeader("X-CMS", "1");
    xhr.responseType = "json";
    xhr.timeout = 120_000;
    xhr.upload.onprogress = ({ lengthComputable, loaded, total }) => {
      if (lengthComputable) setProgress(Math.round(100 * loaded / total));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response?.asset) {
        uploaded(xhr.response.asset);
        setMessage("Artwork added to Media Library. Save the release to apply it.");
      } else {
        setMessage(xhr.response?.error ?? "Upload failed. Try again.");
      }
    };
    xhr.onerror = xhr.ontimeout = () => setMessage("Upload interrupted. Try again.");
    xhr.onloadend = () => {
      request.current = null;
      setProgress(null);
      uploading(false);
    };
    setMessage("");
    setProgress(0);
    uploading(true);
    xhr.send(body);
  }

  return (
    <div className="artwork-editor">
      <div className="artwork-preview">
        {id ? (
          <img key={id} src={"/asterone/file/" + id} alt="Release artwork" onLoad={(event) => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            setDimensions({ id, width: naturalWidth, height: naturalHeight });
          }} onError={() => setMessage("The selected image could not be displayed.")} />
        ) : <span>No artwork selected</span>}
      </div>
      <div>
        <div className={dragging ? "artwork-drop dragging" : "artwork-drop"}
          onDragOver={(event) => {
            event.preventDefault();
            if (!blocked) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (event.dataTransfer.files.length > 1) {
              setMessage("Drop one image at a time.");
              return;
            }
            upload(event.dataTransfer.files[0]);
          }}>
          <p>Drag &amp; drop artwork here</p>
          <small>JPEG, PNG or WebP · 10 MB maximum · 3000 × 3000 px recommended</small>
          <input ref={input} type="file" accept={formats.join(",")} hidden onChange={(event) => {
            upload(event.target.files?.[0]);
            event.target.value = "";
          }} />
          <button type="button" disabled={blocked} onClick={() => input.current?.click()}>
            {id ? "Replace" : "Upload Artwork"}
          </button>
        </div>
        <label>
          Select from Media Library
          <select value={id ?? ""} disabled={blocked} onChange={(event) => {
            setMessage("");
            change(event.target.value || undefined);
          }}>
            <option value="">None</option>
            {media.filter(({ mime }) => formats.includes(mime)).map((entry) => (
              <option key={entry.id} value={entry.id}>{entry.name}</option>
            ))}
          </select>
        </label>
        {asset && <div className="artwork-meta">
          <span>{dimensions?.id === id && `${dimensions.width} × ${dimensions.height} px · `}
            {asset.mime.split("/")[1].toUpperCase()} · {new Intl.NumberFormat("en").format(asset.bytes)} bytes</span>
          <button type="button" disabled={blocked} onClick={() => {
            setMessage("");
            change();
          }}>Remove</button>
        </div>}
        {progress !== null && <div className="artwork-progress">
          <progress aria-label="Artwork upload progress" max={100} value={progress} />
          <span>{progress === 100 ? "Processing artwork…" : `${progress}% uploaded`}</span>
        </div>}
        <p role="status">{message}</p>
      </div>
    </div>
  );
}
