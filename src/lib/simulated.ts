/**
 * Whether the interface marks the simulated steps as simulated.
 *
 * Three things are simulated in this prototype: the bank transfer, the Remita
 * settlement and the NIN lookup. The TWB judges score "real vs simulated", so the
 * labels are on by default. Set NEXT_PUBLIC_SHOW_SIMULATED=0 to hide them.
 */
export const SHOW_SIMULATED = process.env.NEXT_PUBLIC_SHOW_SIMULATED !== "0";
