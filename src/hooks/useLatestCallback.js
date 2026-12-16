import { useCallback, useLayoutEffect, useRef } from "react";

// Pengganti useEffectEvent: Next 15 membawa React canary sendiri yang belum
// mengekspor useEffectEvent. Mengembalikan fungsi dengan identitas stabil yang
// selalu memanggil versi terbaru dari `fn`, sehingga aman dipakai di effect
// tanpa menjadi pemicu ulang.
export default function useLatestCallback(fn) {
	const ref = useRef(fn);
	useLayoutEffect(() => {
		ref.current = fn;
	});
	return useCallback((...args) => ref.current(...args), []);
}
