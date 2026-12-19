import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="notfound">
      <img src="/assets/img/logo.png" alt="Valyria Parfums" width={96} height={96} />
      <h1>Esta página no existe</h1>
      <p>Puede que el perfume ya no esté en la tienda.</p>
      <Link className="btn btn--gold" href="/">Ir a la tienda</Link>
    </main>
  );
}
