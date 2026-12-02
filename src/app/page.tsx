"use client";

import Image from "next/image";
import { useRef, useState, useSyncExternalStore } from "react";
import { checkoutUrl, money, products } from "@/lib/catalog";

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

export default function Home() {
  const saved = useSyncExternalStore(subscribeBag, readBag, () => "");
  const selected = products.filter(product => saved.split(",").includes(product.id));
  const subtotal = selected.reduce((sum, product) => sum + product.price, 0);
  const destination = checkoutUrl(selected.map(product => product.id));
  const bag = useRef<HTMLDialogElement>(null);
  const [message, announce] = useState("");

  return <>
    <a className="skip" href="#collection">Skip to products</a>
    <header id="top">
      <nav aria-label="Main navigation">
        <a className="nav-shop" href="#collection">Shop body care</a>
        <a href="#top" aria-label="GARDIN Cosmetics home"><Brand /></a>
        <button className="bag-trigger" onClick={() => bag.current?.showModal()} aria-haspopup="dialog">
          <svg width="18" height="20" viewBox="0 0 20 22" fill="none" aria-hidden="true"><path d="M3 7h14l1 13H2L3 7Zm3 0V5a4 4 0 0 1 8 0v2" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"/></svg>
          Bag ({selected.length})
        </button>
      </nav>
    </header>

    <main>
      <section className="campaign" aria-labelledby="campaign-title">
        <div className="campaign-copy">
          <p className="kicker">Gourmand body care</p>
          <h1 id="campaign-title">A little care.<br/><em>A little sweetness.</em></h1>
          <p className="intro">Meet our rich body butters and golden shimmer oil, scented with warm vanilla.</p>
          <a className="shop-button" href="#collection">Shop the collection</a>
        </div>
        <div className="campaign-photo"><Image src="/images/gardin-portrait-duo-clean.png" alt="Two women from the GARDIN Cosmetics campaign" fill sizes="(min-width: 760px) 49vw, 100vw" priority /></div>
      </section>

      <section id="collection" className="collection" aria-labelledby="collection-title">
        <div className="collection-heading"><h2 id="collection-title">The body collection</h2><span>3 products</span></div>
        <div className="product-grid">{products.map(product => {
          const inBag = selected.some(item => item.id === product.id);
          return <article key={product.id}>
            <div className="product-photo"><Image src={"/images/" + product.photo + ".webp"} alt={product.name + " " + product.kind} fill sizes="(min-width: 760px) 31vw, 92vw" /></div>
            <p className="type">{product.kind}{product.size && " · " + product.size}</p>
            <h3>{product.name}</h3>
            <p className="price"><span>{money(product.price)}</span> <s aria-label={"Original price " + money(product.original)}>{money(product.original)}</s></p>
            <p className="description">{product.details}</p>
            <button className="product-action" aria-label={(inBag ? "View bag for " : "Add to bag: ") + product.name + " " + product.kind} onClick={() => {
              if (inBag) { bag.current?.showModal(); return; }
              changeBag(product.id, true);
              announce(product.name + " " + product.kind + " added to your bag.");
              bag.current?.showModal();
            }}>{inBag ? "View bag" : "Add to bag"}</button>
          </article>;
        })}</div>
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
            <div><strong>{item.name}</strong><p>{item.kind}</p><button className="remove" aria-label={"Remove " + item.name + " " + item.kind} onClick={() => changeBag(item.id, false)}>Remove</button></div>
            <span>{money(item.price)}</span>
          </li>)}</ul>
          <p className="subtotal"><strong>Subtotal</strong><strong>{money(subtotal)}</strong></p>
          <p className="handoff">Subtotal is for one of each. On Shopier, add your quantities to the basket to see shipping and complete payment.</p>
          <a className="checkout" href={destination}>Continue to Shopier</a>
        </> : <p className="empty">Your bag is empty.</p>}
        <button className="continue" onClick={() => {bag.current?.close();document.getElementById("collection")?.scrollIntoView();}}>Continue shopping</button>
      </div>
    </dialog>
  </>;
}
