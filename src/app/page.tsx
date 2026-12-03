"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { checkoutUrl, money, products } from "@/lib/catalog";

import { availability, useInventory } from "@/lib/use-inventory";

const storageKey = "gardin-bag-v1";
const bagEvent = "gardin-bag-updated";
let savedBag = "";
function readBag() {
  try { return localStorage.getItem(storageKey) ?? savedBag; }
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
function changeBag(id: string, add: boolean) {
  const ids = new Set(readBag().split(",").filter(Boolean));
  if (add) ids.add(id);
  else ids.delete(id);
  savedBag = [...ids].join(",");
  try { localStorage.setItem(storageKey, savedBag); } catch { /* Available in memory for this visit. */ }
  window.dispatchEvent(new Event(bagEvent));
}
function Brand() {
  return <span className="wordmark">GARDIN<i>Cosmetics</i></span>;
}

function Campaign() {
  return <section className="campaign" aria-labelledby="campaign-title">
    <CampaignFilm />
    <div className="campaign-art">
      <Image src="/images/gardin-portrait-duo-clean.png" alt="Two smiling models from GARDIN’s body care campaign" fill sizes="(min-width:760px) 35vw, (min-width:600px) 38vw, 68vw" priority />
    </div>
    <div className="campaign-copy">
      <p className="kicker">Gourmand body care</p>
      <h1 id="campaign-title">A little care.<br/><em>A little sweetness.</em></h1>
      <p className="intro">Meet our rich body butters and golden shimmer oil, scented with warm vanilla.</p>
      <a className="shop-button" href="#collection">Shop the collection</a>
    </div>
  </section>;
}

function CampaignFilm() {
  const player = useRef<HTMLVideoElement>(null);
  const wantsPlayback = useRef<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = player.current;
    if (!video || !("IntersectionObserver" in window)) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    const update = () => {
      if (inView && !document.hidden && (wantsPlayback.current ?? !motion.matches)) {
        void video.play().catch(() => {});
      } else {
        video.pause();
      }
    };
    const onPreferenceChange = () => { wantsPlayback.current = null; update(); };
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; update(); }, { threshold: 0.01 });
    observer.observe(video);
    document.addEventListener("visibilitychange", update);
    motion.addEventListener("change", onPreferenceChange);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      motion.removeEventListener("change", onPreferenceChange);
      video.pause();
    };
  }, []);

  return <>
    <video className="hero-film" ref={player} muted playsInline loop preload="metadata" poster="/images/campaign-film.webp"
      src="/videos/gardin-campaign.mp4" aria-label="GARDIN campaign film with whipped butter, vanilla and luminous skin"
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)} />
    {!failed &&
      <button className="film-control" type="button" onClick={() => {
        const video = player.current;
        if (!video) return;
        wantsPlayback.current = video.paused;
        if (video.paused) void video.play().catch(() => {});
        else video.pause();
      }}>
        <span aria-hidden="true">{playing ? "Ⅱ" : "▷"}</span>{playing ? "Pause film" : "Play film"}
      </button>}
  </>;
}


export default function Home() {
  const saved = useSyncExternalStore(subscribeBag, readBag, () => "");
  const selected = products.filter(product => saved.split(",").includes(product.id));
  const { snapshot, refresh } = useInventory();
  const [checking, setChecking] = useState(false);
  const soldOut = selected.some(item => availability(snapshot, item.id) === "sold-out");
  const subtotal = selected.filter(item => availability(snapshot, item.id) !== "sold-out").reduce((sum, product) => sum + product.price, 0);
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

  return <>
    <a className="skip" href="#collection">Skip to products</a>
    <header id="top">
      <nav aria-label="Main navigation">
        <a className="nav-shop" href="#collection">Shop<span className="nav-qualifier">&nbsp;body care</span></a>
        <a href="#top" aria-label="GARDIN Cosmetics home"><Brand /></a>
        <button className="bag-trigger" onClick={() => bag.current?.showModal()} aria-haspopup="dialog">
          <svg width="18" height="20" viewBox="0 0 20 22" fill="none" aria-hidden="true"><path d="M3 7h14l1 13H2L3 7Zm3 0V5a4 4 0 0 1 8 0v2" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/></svg>
          Bag ({selected.length})
        </button>
      </nav>
    </header>

    <main>
      <Campaign />

      <section ref={collection} id="collection" className="collection" aria-labelledby="collection-title">
        <div className="collection-heading"><h2 id="collection-title">The body collection</h2><span>3 products</span></div>
        <div className="product-grid">{products.map(product => {
          const inBag = selected.some(item => item.id === product.id);
          const stock = availability(snapshot, product.id);
          const unavailable = stock === "sold-out";
          return <article key={product.id} className={unavailable ? "sold-out" : undefined}>
            <div className="product-photo"><Image src={"/images/" + product.photo + ".webp"} alt={product.name + " " + product.kind} fill sizes="(min-width: 1000px) 30vw, (min-width: 600px) 39vw, 92vw" />{unavailable && <span className="stock-note">Back soon</span>}</div>
            <div className="product-copy">
            <p className="type">{product.kind}{product.size && " · " + product.size}</p>
            <h3>{product.name}</h3>
            <p className="price"><span>{money(product.price)}</span> <s aria-label={"Original price " + money(product.original)}>{money(product.original)}</s></p>
            <p className="description">{product.details}</p>
            {stock === "unknown" ? <a className="product-action" href={checkoutUrl([product.id])}>Check availability on Shopier</a> :
            <button className="product-action" disabled={unavailable || stock === "pending"} aria-label={unavailable ? product.name + " " + product.kind + " is sold out" : (inBag ? "View bag for " : "Add to bag: ") + product.name + " " + product.kind} onClick={() => {
              if (inBag) { bag.current?.showModal(); return; }
              changeBag(product.id, true);
              announce(product.name + " " + product.kind + " added to your bag.");
              bag.current?.showModal();
            }}><span>{unavailable ? "Sold out" : inBag ? "View bag" : "Add to bag"}</span>{!unavailable && <span aria-hidden="true">{inBag ? "✓" : "+"}</span>}</button>}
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
    <footer><Brand/><p>© 2026 GARDIN Cosmetics</p><a href="https://www.instagram.com/gardincosmetics/" rel="noreferrer" target="_blank">Instagram</a></footer>
    <div className="sr-only" role="status">{message}</div>
    <dialog ref={bag} aria-labelledby="bag-title" onClick={event => { if (event.target === bag.current) bag.current.close(); }}>
      <div className="bag-inner">
        <div className="bag-heading"><h2 id="bag-title">Your bag</h2><button className="close" aria-label="Close bag" onClick={() => bag.current?.close()}>×</button></div>
        {selected.length ? <>
          <ul>{selected.map(item => <li key={item.id}>
            <Image src={"/images/" + item.photo + ".webp"} alt="" width={76} height={76}/>
            <div><strong>{item.name}</strong><p>{item.kind}</p>{availability(snapshot, item.id) === "sold-out" && <p>Sold out · Back soon</p>}<button className="remove" aria-label={"Remove " + item.name + " " + item.kind} onClick={() => changeBag(item.id, false)}>Remove</button></div>
            <span>{money(item.price)}</span>
          </li>)}</ul>
          <p className="subtotal"><strong>Subtotal</strong><strong>{money(subtotal)}</strong></p>
          <p className="handoff">Subtotal is for one of each. On Shopier, add your quantities to the basket to see shipping and complete payment.</p>
          {soldOut && <p className="handoff" role="status">Remove the sold-out item to continue.</p>}
          <button className="checkout" disabled={soldOut || checking || snapshot.mode === "pending"} onClick={async () => {
            setChecking(true);
            try {
              const current = await refresh();
              const ids = readBag().split(",").filter(Boolean);
              const url = checkoutUrl(ids);
              if (url && !ids.some(id => availability(current, id) === "sold-out")) window.location.assign(url);
            } finally { setChecking(false); }
          }}>{checking ? "Checking availability…" : "Continue to Shopier"}</button>
        </> : <p className="empty">Your bag is empty.</p>}
        <button className="continue" onClick={() => {bag.current?.close();document.getElementById("collection")?.scrollIntoView();}}>Continue shopping</button>
      </div>
    </dialog>
  </>;
}
