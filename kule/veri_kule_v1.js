/* veri_kule_v1.js — olculen kuleler, Python tarayicisinin cikardigi ham ifadeler.
 * Kaynak: anthropics/formal-math, lattices, commit 6bb031d. Ifadeler elle yazilmadi.
 */
var VERI_KULE = [
 {
  "ad": "Quantum/Prepare/Quick",
  "us": 28,
  "M": "(e + j.log2 + 2) ^ 6",
  "sol": "2 * (9 * (2 * (e + j.log2 + 2)) ^ 6 * 193546)",
  "sonraki": "    _ ≤ (e + j.log2 + 2) ^ 28 * (e + j.log2 + 2) ^ 6 := by gcongr; omega     _ = (e + j.log2 + 2) ^ 34 := (pow_add ..).s",
  "C": "222964992",
  "satir": 26
 },
 {
  "ad": "Quantum/.../Toffoli",
  "us": 28,
  "M": "(B + 1) ^ 3",
  "sol": "3 * 395 ^ 3 * (B + 1) ^ 3",
  "sonraki": " theorem two_mul_card_compile_le (h : (Gate.xor c fuel ins outs).Within B) :",
  "C": "184889625",
  "satir": 403
 },
 {
  "ad": "Quantum/Expand/Host",
  "us": 43,
  "M": "D.M ^ 10 * D.M ^ 4",
  "sol": "2 ^ 43 * 256 ^ 10 * D.M ^ 4",
  "sonraki": "    _ = _ := by rw [Dims.unit]; ring ",
  "C": "8796093022208",
  "satir": 264
 },
 {
  "ad": "Quantum/Play/Steps",
  "us": 43,
  "M": "D.M ^ 10 * D.M ^ 4",
  "sol": "2 ^ 43 * 256 ^ 10 * D.M ^ 4",
  "sonraki": "        gcongr         have : 0 < D.n := Nat.add_pos_right _ D.number_pos",
  "C": "8796093022208",
  "satir": 326
 },
 {
  "ad": "Cited/Reg09/Main",
  "us": 29,
  "M": "X ^ 9 * S",
  "sol": "40000 * X ^ 5 * (25 * X ^ 2 * S) + 3 * X * (40000 * X ^ 5) * (400 * X ^ 3 * S + 22 * S)",
  "sonraki": " theorem call_iterStep (ξ K) : (iterStep κ B w ξ).call K = K ⟨B, w, κ, ξ⟩ := call_query (S := stepSig n _) K _",
  "C": "51640000",
  "satir": 86
 },
 {
  "ad": "P01/Constants",
  "us": 19,
  "M": "(Ca * N ^ 8)",
  "sol": "4 * 17 ^ 4 * (Ca * N ^ 8)",
  "sonraki": "    _ = _ := by rw [cast_Ca, ← mul_assoc, ← pow_add] ",
  "C": "334084",
  "satir": 94
 },
 {
  "ad": "Trusted/Machine/Absorb",
  "us": 12,
  "M": "(2 ^ k) ^ 12",
  "sol": "2 ^ 10 * (2 ^ k) ^ 2",
  "sonraki": "    _ = _ := (mul_pow ..).symm ",
  "C": "1024",
  "satir": 50
 },
 {
  "ad": "P01/Claims/Solvable",
  "us": 4,
  "M": "r ^ 2 * lg ^ 2",
  "sol": "2 ^ 4 * r ^ 2 * lg ^ 1",
  "sonraki": "      _ = _ := by ring   exact steps_le (Iso.rpow_le_quasi hr hβ (one_le_mul_of_one_le_of_one_le one_le_R one_le_f) (by ",
  "C": "16",
  "satir": 288
 },
 {
  "ad": "P01/MaxSlope/Exist",
  "us": 7,
  "M": "M ^ 3",
  "sol": "2 * M ^ 3 + 96 * M ^ 3",
  "sonraki": "    _ ≤ M ^ 7 * M ^ 3 := by gcongr     _ = _ := by ring",
  "C": "98",
  "satir": 248
 }
];
