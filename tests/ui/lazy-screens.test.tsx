import { render, screen } from '@testing-library/react';
import { Component, Suspense, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { lazyScreen } from '@/app/screens';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

class Boundary extends Component<{ children: ReactNode }, { error: string | null }> {
  override state = { error: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }
  override render() {
    return this.state.error ? <p>Failed: {this.state.error}</p> : this.props.children;
  }
}

const Page = () => <h1>Loaded page</h1>;

describe('route-level code splitting', () => {
  it('shows the loading fallback, then the screen; later mounts render immediately', async () => {
    const load = deferred<{ Page: typeof Page }>();
    const Screen = lazyScreen(
      () => load.promise,
      (m) => m.Page,
    );
    const first = render(
      <Suspense fallback={<p>Loading page</p>}>
        <Screen />
      </Suspense>,
    );
    expect(screen.getByText('Loading page')).toBeInTheDocument();
    load.resolve({ Page });
    expect(await screen.findByRole('heading', { name: 'Loaded page' })).toBeInTheDocument();
    first.unmount();

    render(
      <Suspense fallback={<p>Loading page</p>}>
        <Screen />
      </Suspense>,
    );
    expect(screen.getByRole('heading', { name: 'Loaded page' })).toBeInTheDocument();
    expect(screen.queryByText('Loading page')).not.toBeInTheDocument();
  });

  it('preload fetches the module once and a failed load can be retried', async () => {
    let calls = 0;
    let fail = true;
    const Screen = lazyScreen(
      () => {
        calls += 1;
        return fail ? Promise.reject(new Error('chunk failed')) : Promise.resolve({ Page });
      },
      (m) => m.Page,
    );
    await expect(Screen.preload()).rejects.toThrow('chunk failed');
    fail = false;
    await Screen.preload();
    await Screen.preload();
    expect(calls).toBe(2);
    render(
      <Boundary>
        <Suspense fallback={<p>Loading page</p>}>
          <Screen />
        </Suspense>
      </Boundary>,
    );
    expect(screen.getByRole('heading', { name: 'Loaded page' })).toBeInTheDocument();
  });
});
