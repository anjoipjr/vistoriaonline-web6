// A edição PHP não usa RPC do Start; preserva a interface dos mesmos formulários.
export function useServerFn<T extends (...args: never[]) => Promise<unknown>>(fn: T): T { return fn; }
