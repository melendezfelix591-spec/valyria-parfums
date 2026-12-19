'use client';
import { useActionState } from 'react';
import { login } from '../actions';

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <main className="login">
      <form className="login__card" action={action}>
        <img src="/assets/img/logo.png" alt="Valyria Parfums" width={84} height={84} />
        <h1>Panel de la tienda</h1>
        <p>Entra para agregar y editar tus perfumes.</p>
        <label className="afield">
          <span>Contraseña</span>
          <input type="password" name="password" autoComplete="current-password" required autoFocus />
        </label>
        {state?.error && <p className="aerror" role="alert">{state.error}</p>}
        <button className="btn btn--gold btn--block" disabled={pending}>{pending ? 'Entrando…' : 'Entrar'}</button>
        <a className="login__back" href="/">← Volver a la tienda</a>
      </form>
    </main>
  );
}
