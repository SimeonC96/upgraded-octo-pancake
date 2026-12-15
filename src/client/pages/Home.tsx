import { useState } from 'preact/hooks';

export function Home() {
  const [code, setCode] = useState('');
  return (
    <div class="page home">
      <h1 class="logo">Party</h1>
      <form
        class="card stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim()) location.href = `/play?room=${encodeURIComponent(code.trim().toUpperCase())}`;
        }}
      >
        <input
          class="code-input"
          value={code}
          maxLength={4}
          placeholder="ROOM"
          autoCapitalize="characters"
          onInput={(e) => setCode(e.currentTarget.value.toUpperCase())}
        />
        <button class="primary" disabled={code.trim().length !== 4}>
          Join
        </button>
      </form>
      <a class="button ghost" href="/host">
        Host a game
      </a>
      <a class="button ghost" href="/plan">
        Questions
      </a>
    </div>
  );
}
