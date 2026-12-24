"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { checkoutUrl, shopierStore, money, products as catalog } from "@/lib/catalog";

import { decodeBag, encodeBag } from "@/lib/bag";
import { stockLimit, availability, useInventory } from "@/lib/use-inventory";

const storageKey = "gardin-bag-v1";
const bagEvent = "gardin-bag-updated";
const ids = catalog.map(product => product.id);
let savedBag = "";
let memoryOnly = false;
function readBag() {
  try { return memoryOnly ? savedBag : localStorage.getItem(storageKey) ?? ""; }
  catch { return savedBag; }
}
function subscribeBag(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(bagEvent, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(bagEvent, notify);
  };
}
function changeBag(id: string, delta: number | "remove", limit?: number) {
  const lines = decodeBag(readBag(), ids);
  const quantity = (lines[id] ?? 0) + (delta === "remove" ? 0 : delta);
  if (delta === "remove" || quantity <= 0) delete lines[id];
  else {
    if (!Number.isSafeInteger(quantity) || (delta > 0 && limit !== undefined && quantity > limit)) return false;
    lines[id] = quantity;
  }
  savedBag = encodeBag(lines);
  try { localStorage.setItem(storageKey, savedBag); memoryOnly = false; } catch { memoryOnly = true; }
  window.dispatchEvent(new Event(bagEvent));
  return true;
}

function Quantity({ name, value, max, onChange, disabled = false }: {
  name: string; value: number; max?: number; onChange: (delta: number) => void; disabled?: boolean;
}) {
  return <div className="quantity" role="group" aria-label={"Quantity for " + name}>
    <button type="button" aria-label={"Decrease quantity of " + name} disabled={disabled || value <= 1} onClick={() => onChange(-1)}>−</button>
    <span aria-live="polite" aria-atomic="true">{value}</span>
    <button type="button" aria-label={"Increase quantity of " + name} disabled={disabled || (max !== undefined && value >= max)} onClick={() => onChange(1)}>+</button>
  </div>;
}

function Brand() {
  return <span className="wordmark">GARDIN<i>Body Care</i></span>;
}

function Campaign() {
  return <section className="campaign" aria-labelledby="campaign-title">
    <CampaignFilm />
    <div className="campaign-art">
      <Image src="/images/gardin-portrait-duo-clean.png" alt="Two smiling models from GARDIN’s body care campaign" fill sizes="(min-width:600px) 48vw, 100vw" priority />
    </div>
    <div className="campaign-copy">
      <p className="kicker">Gourmand body care</p>
      <h1 id="campaign-title">A little care.<br/><em>A little sweetness.</em></h1>
      <p className="intro">Explore rich cocoa and shea butters, warm vanilla scents and golden shimmer oil.</p>
      <a className="shop-button" href="#collection">Shop the collection</a>
    </div>
  </section>;
}

function CampaignFilm() {
  const player = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = player.current;
    if (!video || !("IntersectionObserver" in window)) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    const update = () => {
      if (inView && !document.hidden && !motion.matches) {
        void video.play().catch(() => {});
      } else {
        video.pause();
      }
    };
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; update(); }, { threshold: 0.01 });
    observer.observe(video);
    document.addEventListener("visibilitychange", update);
    motion.addEventListener("change", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      motion.removeEventListener("change", update);
      video.pause();
    };
  }, []);

  return <video className="hero-film" ref={player} muted playsInline loop preload="metadata" poster="/images/campaign-film.webp"
    src="/videos/gardin-campaign.mp4" aria-hidden="true" />;
}


export default function Home() {
  const saved = useSyncExternalStore(subscribeBag, readBag, () => "");
  const quantities = decodeBag(saved, ids);
  const { snapshot, refresh, checkOnVisit } = useInventory();
  const [failedPhotos, setFailedPhotos] = useState<Record<string, string>>({});
  const products = catalog.map(base => {
    const live = snapshot.mode === "live" ? snapshot.details?.[base.id] : undefined;
    const fallback = "/images/" + base.photo + ".webp";
    const photo = live?.image && failedPhotos[base.id] !== live.image ? live.image : fallback;
    return { ...base, ...live?.pricing, name: live?.title ?? base.name, label: live?.title ?? (base.name + " " + base.kind),
      details: live?.description ?? base.details, photo, fallback };
  });
  function photoFailed(item: typeof products[number]) {
    if (item.photo !== item.fallback) setFailedPhotos(previous => ({ ...previous, [item.id]: item.photo }));
  }
  const selected = products.filter(product => quantities[product.id]);
  const count = selected.reduce((sum, p) => sum + quantities[p.id], 0);
  const [picks, setPicks] = useState<Record<string, number>>({});
  const [checking, setChecking] = useState(false);
  const [bagNotice, setBagNotice] = useState("");
  const checkoutAttempt = useRef(0);
  const exceedsStock = selected.some(item => quantities[item.id] > (stockLimit(snapshot, item.id) ?? Infinity));
  const subtotal = selected.reduce((sum, item) => sum + item.price * quantities[item.id], 0);
  const bag = useRef<HTMLDialogElement>(null);
  const [message, announce] = useState("");

  const collection = useRef<HTMLElement>(null);
  useEffect(() => {
    const cards = collection.current?.querySelectorAll("article");
    if (!cards || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("entered");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.08 });
    cards.forEach(card => observer.observe(card));
    return () => observer.disconnect();
  }, []);

  function cancelCheckout() {
    checkoutAttempt.current++;
    setChecking(false);
    setBagNotice("");
  }

  async function checkBag(proceed: boolean) {
    const attempt = ++checkoutAttempt.current;
    const reviewedBag = saved;
    setBagNotice("");
    setChecking(true);
    try {
      const current = await refresh(true);
      if (attempt !== checkoutAttempt.current || !bag.current?.open) return;
      if (readBag() !== reviewedBag) {
        setBagNotice("Your bag changed. Review the items and quantities before checking out.");
        return;
      }
      const lines = decodeBag(reviewedBag, ids);
      if (proceed && current.mode === "live" && selected.some(item => {
        const pricing = current.details?.[item.id]?.pricing;
        return pricing && pricing.price !== item.price;
      })) {
        setBagNotice("A price changed on Shopier. Review your updated subtotal before checking out.");
        return;
      }
      const overLimit = Object.entries(lines).some(([id, quantity]) => quantity > (stockLimit(current, id) ?? Infinity));
      const url = checkoutUrl(Object.keys(lines));
      if (proceed && url && !overLimit) window.location.assign(url);
    } finally {
      if (attempt === checkoutAttempt.current) setChecking(false);
    }
  }

  return <>
    <a className="skip" href="#collection">Skip to products</a>
    <header id="top">
      <nav aria-label="Main navigation">
        <a className="nav-shop" href="#collection">Shop<span className="nav-qualifier">&nbsp;body care</span></a>
        <a href="#top" aria-label="GARDIN Body Care home"><Brand /></a>
        <button className="bag-trigger" onClick={() => { bag.current?.showModal(); checkOnVisit(); }} aria-haspopup="dialog">
          <svg width="18" height="20" viewBox="0 0 20 22" fill="none" aria-hidden="true"><path d="M3 7h14l1 13H2L3 7Zm3 0V5a4 4 0 0 1 8 0v2" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/></svg>
          Bag ({count})
        </button>
      </nav>
    </header>

    <main>
      <Campaign />

      <section ref={collection} id="collection" className="collection" aria-labelledby="collection-title">
        <div className="collection-heading"><h2 id="collection-title">The body collection</h2><span>{products.length} products</span></div>
        <noscript><p className="handoff"><a className="editorial-link" href={shopierStore}>Shop the collection on Shopier</a></p></noscript>
        <div className="product-grid">{products.map(product => {
          const label = product.label;
          const limit = stockLimit(snapshot, product.id);
          const remaining = limit === undefined ? undefined : Math.max(0, limit - (quantities[product.id] ?? 0));
          const pick = Math.max(1, Math.min(picks[product.id] ?? 1, remaining ?? Infinity));
          const stock = availability(snapshot, product.id);
          const unavailable = stock === "sold-out";
          return <article key={product.id} className={unavailable ? "sold-out" : undefined}>
            <div className="product-photo"><Image src={product.photo} quality={85} onError={() => photoFailed(product)} alt={label} fill sizes="(min-width: 1000px) 30vw, (min-width: 600px) 39vw, 92vw" />{unavailable && <span className="stock-note">Back soon</span>}</div>
            <div className="product-copy">
            <p className="type">{product.kind}{product.size && " · " + product.size}{product.freeShipping && " · Free shipping"}</p>
            <h3>{product.name}</h3>
            <p className="price"><span>{money(product.price)}</span> {product.original > product.price && <s aria-label={"Original price " + money(product.original)}>{money(product.original)}</s>}</p>
            <p className="description">{product.details}</p>
            <div className="purchase-row">
              {!unavailable && <Quantity name={label} value={pick} max={remaining} disabled={checking || remaining === 0}
                onChange={delta => setPicks(previous => ({ ...previous, [product.id]: pick + delta }))} />}
              <button className="product-action" disabled={unavailable || checking}
                aria-label={unavailable ? label + " is sold out" : remaining === 0 ? "View bag for " + label : "Add to bag: " + label} onClick={() => {
                  if (remaining !== 0 && changeBag(product.id, pick, limit)) {
                    announce(pick + " × " + label + " added to your bag.");
                    setPicks(previous => ({ ...previous, [product.id]: 1 }));
                  }
                  bag.current?.showModal();
                  checkOnVisit();
                }}><span>{unavailable ? "Sold out" : remaining === 0 ? "View bag" : "Add to bag"}</span>{!unavailable && <span aria-hidden="true">{remaining === 0 ? "✓" : "+"}</span>}</button>
            </div>
            </div>
          </article>;
        })}</div>
      </section>
      <section className="editorial" aria-labelledby="editorial-title">
        <div className="editorial-spread">
          <div className="solo-portrait"><Image src="/images/gardin-portrait-solo-clean.png" alt="GARDIN campaign portrait of a model in a white knit top" fill sizes="(min-width:760px) 40vw, 84vw" /></div>
          <div className="editorial-heading">
            <h2 id="editorial-title">The GARDIN campaign</h2>
            <p>Soft skin, warm vanilla and a touch of golden shimmer.</p>
            <a className="editorial-link" href="#collection">Explore the body collection <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </section>
    </main>
    <footer><Brand/><p>© 2026 GARDIN Body Care</p><a href="https://www.instagram.com/gardin_bodycare/" rel="noreferrer" target="_blank">Instagram</a></footer>
    <div className="sr-only" role="status">{message}</div>
    <dialog ref={bag} onClose={cancelCheckout} aria-labelledby="bag-title" onClick={event => { if (event.target === bag.current) bag.current.close(); }}>
      <div className="bag-inner">
        <div className="bag-heading"><h2 id="bag-title">Your bag</h2><button className="close" aria-label="Close bag" onClick={() => bag.current?.close()}>×</button></div>
        {selected.length ? <>
          <ul>{selected.map(item => <li key={item.id}>
            <Image src={item.photo} onError={() => photoFailed(item)} alt="" width={76} height={76}/>
            <div><strong>{item.name}</strong><p>{item.kind}</p>
              {quantities[item.id] > (stockLimit(snapshot, item.id) ?? Infinity) && availability(snapshot, item.id) !== "sold-out" && <p>Only {stockLimit(snapshot, item.id)} available.</p>}
              {availability(snapshot, item.id) === "sold-out" ? <p>Sold out · Back soon</p> :
                <Quantity name={item.label} value={quantities[item.id]} max={stockLimit(snapshot, item.id)} disabled={checking}
                  onChange={delta => changeBag(item.id, delta, stockLimit(snapshot, item.id))} />}
              <button className="remove" disabled={checking} aria-label={"Remove " + item.name + " " + item.kind} onClick={() => changeBag(item.id, "remove")}>Remove</button>
            </div>
            <span>{money(item.price * quantities[item.id])}</span>
          </li>)}</ul>
          <p className="subtotal"><strong>Subtotal</strong><strong>{money(subtotal)}</strong></p>
          <p className="handoff">Shopier opens the products in your bag. Select the same quantities there to see shipping and pay.</p>
          {bagNotice && <p className="handoff" role="status">{bagNotice}</p>}
          {exceedsStock && <div className="handoff">
            <p role="status">Stock has changed. Reduce the quantity or remove the sold-out item to continue.</p>
            <button className="remove" disabled={checking} onClick={() => void checkBag(false)}>Refresh availability</button>
          </div>}
          <button className="checkout" disabled={exceedsStock || checking} onClick={() => void checkBag(true)}>
            {checking ? "Checking availability…" : "Check out on Shopier"}
          </button>
        </> : <p className="empty">Your bag is empty.</p>}
        <button className="continue" onClick={() => {bag.current?.close();document.getElementById("collection")?.scrollIntoView();}}>Continue shopping</button>
      </div>
    </dialog>
  </>;
}
