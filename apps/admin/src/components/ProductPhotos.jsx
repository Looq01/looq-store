import { useEffect, useRef, useState } from "react";
import { GoogleLogo, ImageSquare, Images, UploadSimple, X } from "@phosphor-icons/react";
import { Button, Dialog, SkeletonBlock, toast } from "@looq-store/shared/ui";
import { api } from "../lib/api";
import { useAdmin } from "../lib/context";
import { errMsg, useAsync } from "../lib/util";
import { PHOTO_ACCEPT, preparePhoto } from "../lib/photos";
import { ErrorState, Notice, Segmented, Thumb } from "./common";
import { ConfirmButton } from "./integrations/Parts";

const isUploaded = (url) => /\/api\/img\/[\w-]+$/.test(url);
const same = (a, b) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();
const COLOUR = /^colou?rs?$/i;
/** Errors that mean "stop, the Google connection needs attention". */
const GOOGLE_STOP = new Set(["google_not_connected", "google_reconnect_required", "drive_full", "drive_api_disabled", "too_many_images"]);

/** A drop target. `onFiles` gets the dropped files. */
function DropArea({ as: Tag = "div", onFiles, disabled, className = "", children }) {
  const [over, setOver] = useState(false);
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
  return (
    <Tag
      className={`rounded-tile border transition-colors ${over ? "border-ink bg-tile" : "border-transparent"} ${className}`}
      onDragOver={(e) => { if (!hasFiles(e)) return; e.preventDefault(); if (!disabled) setOver(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setOver(false);
        if (!disabled && e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]);
      }}
    >
      {children}
    </Tag>
  );
}

/** A button that opens the file picker (on a phone: camera or gallery). */
function FileButton({ multiple, onFiles, children, ...rest }) {
  const ref = useRef(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept={PHOTO_ACCEPT}
        multiple={multiple}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => { const files = [...e.target.files]; e.target.value = ""; if (files.length) onFiles(files); }}
      />
      <Button size="sm" variant="secondary" icon={UploadSimple} onClick={() => ref.current?.click()} {...rest}>{children}</Button>
    </>
  );
}

function Progress({ job }) {
  const pct = Math.round((job.progress || 0) * 100);
  return (
    <div className="flex w-full min-w-0 items-center gap-2" role="status">
      <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-pill bg-tile" role="progressbar" aria-label="Uploading photo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className="h-full rounded-pill bg-ink transition-[width] duration-200" style={{ width: `${Math.max(4, pct)}%` }} />
      </div>
      <span className="shrink-0 text-caption tabular-nums text-ink-muted">
        {pct >= 100 ? "Saving to Drive…" : `${pct}%`}{job.total > 1 ? ` · ${job.n} of ${job.total}` : ""}
      </span>
    </div>
  );
}

function SheetPhotos({ urls }) {
  if (!urls.length) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-caption font-medium text-ink">From your sheet</span>
      <div className="flex flex-wrap gap-2">
        {urls.map((u) => <Thumb key={u} src={u} size="h-16 w-16" />)}
      </div>
    </div>
  );
}

/** Every photo the shop has uploaded, to put on this product without uploading it again. */
function Library({ open, onClose, items, onPick, onDelete, busy }) {
  return (
    <Dialog open={open} onClose={onClose} size="xl" title="Your uploaded photos" description="Tap a photo to use it here." footer={<Button variant="ghost" onClick={onClose}>Close</Button>}>
      {items.length === 0 ? (
        <p className="text-body text-ink-muted">Nothing uploaded yet.</p>
      ) : (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {items.map((x) => (
            <li key={x.id} className="flex min-w-0 flex-col items-center gap-1">
              <button
                type="button"
                disabled={busy || !x.available}
                onClick={() => onPick(x.id)}
                aria-label={`Use ${x.name}`}
                className="w-full rounded-tile outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Thumb src={x.url} size="aspect-square w-full" />
              </button>
              <p className="w-full truncate text-center text-caption text-ink-muted" title={x.name}>
                {!x.available ? "Not available" : x.usedBy.length ? `Used ${x.usedBy.length}×` : "Not used"}
              </p>
              <ConfirmButton label="Delete" confirmLabel="Delete everywhere" onConfirm={() => onDelete(x.id)} />
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

/**
 * Photos of one catalogue product: of the product itself, and one per option value (a colour's photo shows for every size).
 * Works for read-only sources too: the photos are kept by the store server, never written into the owner's sheet.
 */
export default function ProductPhotos({ product, onChanged }) {
  const { isAdmin } = useAdmin();
  const q = useAsync(async () => {
    const [shop, mine] = await Promise.all([api.images(), api.productImages(product.id)]);
    return { ...shop, attached: mine.items };
  }, [product.id]);
  const [job, setJob] = useState(null); // the running upload: { target, n, total, progress }
  const [library, setLibrary] = useState(null); // the target being picked for
  const [working, setWorking] = useState(false);
  const [optionName, setOptionName] = useState("");
  const [connecting, setConnecting] = useState(false);

  // a photo dropped just beside a drop area must not make the browser leave the admin
  useEffect(() => {
    const stop = (e) => { if ([...(e.dataTransfer?.types || [])].includes("Files")) e.preventDefault(); };
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => { window.removeEventListener("dragover", stop); window.removeEventListener("drop", stop); };
  }, []);

  const changed = () => { q.reload(); onChanged?.(); };

  if (q.loading && !q.data) return <div role="status" aria-label="Loading photos"><SkeletonBlock className="h-24 w-full" rounded="rounded-card" /></div>;
  if (!q.data) return <ErrorState error={q.error} onRetry={q.reload} title="Couldn't load photos" />;

  const { google, items, attached, limits } = q.data;
  const sheetPhotos = (product.images || []).filter((u) => !isUploaded(u));

  const connect = async () => {
    setConnecting(true);
    try {
      const { url } = await api.googleSheetsConnect(`/products?photos=${encodeURIComponent(product.handle)}`);
      window.location.assign(url);
    } catch (e) {
      toast.error(errMsg(e));
      setConnecting(false);
    }
  };

  if (!google.connected) {
    return (
      <>
        {!google.configured ? (
          <Notice tone="info" title="Photo uploads aren't set up on this server">You can still use photo links in your product source.</Notice>
        ) : (
          <Notice
            tone="warning"
            title="Connect Google to add photos"
            action={isAdmin ? <Button size="sm" icon={GoogleLogo} loading={connecting} onClick={connect}>Connect Google</Button> : null}
          >
            Your photos are saved in your own Google Drive, in a folder made for your shop. We can't see your other files.
            {attached.length > 0 && " The photos you uploaded before are hidden until you connect the same account again."}
            {!isAdmin && " Ask the store owner to connect it."}
          </Notice>
        )}
        <SheetPhotos urls={sheetPhotos} />
      </>
    );
  }

  const own = attached.filter((a) => !a.option);
  const options = (product.options || []).filter((o) => o.values?.length);
  const option = options.find((o) => o.name === optionName) || options.find((o) => COLOUR.test(o.name.trim())) || options[0];

  const upload = async (target, files) => {
    if (job) return;
    const room = target.option ? 1 : Math.max(0, limits.perProduct - own.length);
    if (!room) { toast.error(`A product can have ${limits.perProduct} photos of its own. Remove one first.`); return; }
    const list = files.slice(0, room);
    if (files.length > list.length) toast.warning(target.option ? "One photo per value: only the first one is used." : `Only ${list.length} of these fit on this product.`);
    for (const [i, file] of list.entries()) {
      setJob({ target: target.key, n: i + 1, total: list.length, progress: 0 });
      try {
        const photo = await preparePhoto(file, limits.maxBytes);
        const image = await api.uploadImage(photo.blob, photo.name, (progress) => setJob((j) => j && { ...j, progress }));
        await api.attachImage(product.id, image.id, target.option);
      } catch (e) {
        toast.error(`${file.name}: ${errMsg(e)}`);
        if (GOOGLE_STOP.has(e.code)) break;
      }
    }
    setJob(null);
    changed();
  };

  const act = async (fn) => {
    setWorking(true);
    try { await fn(); } catch (e) { toast.error(errMsg(e)); }
    finally { setWorking(false); changed(); }
  };
  const detach = (image) => act(() => api.detachImage(product.id, image.id, image.option));
  const pick = (imageId) => act(async () => { await api.attachImage(product.id, imageId, library.option); setLibrary(null); });

  const busy = !!job || working;
  const main = { key: "", option: null };

  return (
    <>
      {attached.some((a) => !a.available) && (
        <Notice tone="warning">Some photos were uploaded with another Google account, so shoppers don't see them. Connect that account again or upload them once more.</Notice>
      )}

      <DropArea onFiles={(files) => upload(main, files)} disabled={busy} className="-m-1.5 p-1">
        <div className="flex flex-col gap-2">
          {own.length > 0 && (
            <ul className="flex flex-wrap gap-2.5">
              {own.map((image) => (
                <li key={image.id} className="relative">
                  <Thumb src={image.url} alt={image.name} size="h-24 w-24" />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => detach(image)}
                    aria-label={`Remove ${image.name} from this product`}
                    className="ls-hit absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-pill border border-border bg-surface text-ink shadow-sm hover:bg-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink disabled:opacity-50"
                  >
                    <X size={12} weight="bold" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <FileButton multiple disabled={busy} onFiles={(files) => upload(main, files)}>Add photos</FileButton>
            <Button size="sm" variant="ghost" icon={Images} disabled={busy} onClick={() => setLibrary(main)}>Use an uploaded photo</Button>
          </div>
          {job?.target === main.key && <Progress job={job} />}
          <p className="text-caption text-ink-muted">Drop photos here or choose them. JPEG, PNG or WebP. These show first in your shop.</p>
        </div>
      </DropArea>

      {option && (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-label text-ink">One photo for each {option.name.toLowerCase()}</span>
            {options.length > 1 && <Segmented label="Photos by option" value={option.name} onChange={setOptionName} options={options.map((o) => ({ value: o.name, label: o.name }))} />}
          </div>
          <ul className="flex flex-col gap-1">
            {option.values.map((value) => {
              const image = attached.find((a) => a.option && same(a.option.name, option.name) && same(a.option.value, value));
              const fromSheet = product.variants.find((v) => same(v.options?.[option.name], value) && v.image && !isUploaded(v.image))?.image;
              const target = { key: `${option.name}|${value}`, option: { name: option.name, value } };
              return (
                <DropArea key={value} as="li" onFiles={(files) => upload(target, files)} disabled={busy} className="-mx-1.5 flex flex-wrap items-center gap-3 p-1">
                  {image || fromSheet ? (
                    <Thumb src={image?.url || fromSheet} alt={`${option.name} ${value}`} size="h-14 w-14" />
                  ) : (
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-tile border border-dashed border-border text-ink-muted" aria-hidden="true"><ImageSquare size={20} /></span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-semibold text-ink">{value}</p>
                    {!image && <p className="text-caption text-ink-muted">{fromSheet ? "From your sheet" : "No photo yet"}</p>}
                  </div>
                  {/* on a phone the buttons take their own line, so the value name keeps its room */}
                  <div className="flex w-full items-center gap-1 pl-[68px] sm:w-auto sm:pl-0">
                    <FileButton disabled={busy} onFiles={(files) => upload(target, files)} aria-label={`${image ? "Replace" : "Upload"} the photo for ${value}`}>{image ? "Replace" : "Upload"}</FileButton>
                    <Button size="sm" variant="ghost" icon={Images} disabled={busy} onClick={() => setLibrary(target)} aria-label={`Use an uploaded photo for ${value}`} />
                    {image && <Button size="sm" variant="ghost" icon={X} disabled={busy} onClick={() => detach(image)} aria-label={`Remove the photo for ${value}`} />}
                  </div>
                  {job?.target === target.key && <Progress job={job} />}
                </DropArea>
              );
            })}
          </ul>
        </div>
      )}

      <SheetPhotos urls={sheetPhotos} />

      <Library
        open={!!library}
        onClose={() => setLibrary(null)}
        items={items}
        busy={working}
        onPick={pick}
        onDelete={(id) => act(async () => { await api.deleteImage(id); toast.success("Photo deleted"); })}
      />
    </>
  );
}
