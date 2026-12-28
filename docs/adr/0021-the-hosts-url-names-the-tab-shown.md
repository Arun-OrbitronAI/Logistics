# The host's URL names the Tab shown

The reference host binds the Dashboard's active Tab to `?tab=` (ticket #33).

- **Choosing a Tab adds a history entry.** Back returns to the Tab shown
  before, as it does between pages, and a Tab can be linked to and reloaded.
- **The loader reads `?tab=`.** It is untrusted input, so it is parsed at the
  edge with the rest of the request (CODING_STANDARDS.md).
- **An id that names no Tab is left in the URL**, and the first Tab is shown.
  The Dashboard tells the Product of a change only when the User makes one, so
  a stale link does not rewrite the address or the history.

## Considered Options

- **Replace the history entry.** Back would leave the Dashboard after any
  number of Tabs, losing the way back to the one the User just left.
- **Read `?tab=` in the component.** A Tab would change without waiting for
  the loader, at the price of an exception to the parsing rule. The loader
  only reads the session, so the wait is one short request. A Product on slow
  links can choose otherwise: `activeTabId` takes a value from anywhere.
- **Correct a stale id.** The framework would have to call
  `onActiveTabChange` without a User's action, during a render the Product
  did not ask for.

## Consequences

Each Tab chosen makes one request to the host's loader. Adding or deleting a
Tab changes the Tab shown, so it adds a history entry too.
