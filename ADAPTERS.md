# Writing an adapter

An adapter connects one memory backend to `MemsdkInterface`. Follow these conventions,
so an app can change backends by changing one import and its options.

## Conventions

- **Name:** `memsdk-<backend>`, in `packages/<backend>`.
- **Factory:** the package entry point exports `createSupermemory(options)`, which
  returns a `MemsdkInterface`.
- **Options:** the package also exports the type of `options`, named
  `<Backend>MemoryClientOptions`. Connection settings go there, never into core types.
- **Dependencies:** backend libraries stay in the adapter's own `package.json`. Core has
  types and Zod schemas only.
- **Unsupported operations:** reject with an error that says so. Don't return an empty
  result.

An adapter may also export its client class for people who need more than the factory.

## Examples

| Adapter                              | Options type                | Notes                                      |
| ------------------------------------ | --------------------------- | ------------------------------------------ |
| [`packages/letta`](packages/letta)   | `LettaMemoryClientOptions`  | Also exports the `LettaMemoryClient` class |
| [`packages/worlds`](packages/worlds) | `WorldsMemoryClientOptions` | Supports adding memories only              |

`SupermemoryInterface`, which the Letta adapter returns, is an older name for
`MemsdkInterface`.
