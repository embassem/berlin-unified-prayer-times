package org.berlinprayertimes

// Test-only, portable SHA-256 (FIPS 180-4) for identical JVM and Native parity checks.
// This does not become part of the published library or add a runtime dependency.
@OptIn(ExperimentalUnsignedTypes::class)
private val constants = uintArrayOf(
    0x428a2f98u,0x71374491u,0xb5c0fbcfu,0xe9b5dba5u,0x3956c25bu,0x59f111f1u,0x923f82a4u,0xab1c5ed5u,
    0xd807aa98u,0x12835b01u,0x243185beu,0x550c7dc3u,0x72be5d74u,0x80deb1feu,0x9bdc06a7u,0xc19bf174u,
    0xe49b69c1u,0xefbe4786u,0x0fc19dc6u,0x240ca1ccu,0x2de92c6fu,0x4a7484aau,0x5cb0a9dcu,0x76f988dau,
    0x983e5152u,0xa831c66du,0xb00327c8u,0xbf597fc7u,0xc6e00bf3u,0xd5a79147u,0x06ca6351u,0x14292967u,
    0x27b70a85u,0x2e1b2138u,0x4d2c6dfcu,0x53380d13u,0x650a7354u,0x766a0abbu,0x81c2c92eu,0x92722c85u,
    0xa2bfe8a1u,0xa81a664bu,0xc24b8b70u,0xc76c51a3u,0xd192e819u,0xd6990624u,0xf40e3585u,0x106aa070u,
    0x19a4c116u,0x1e376c08u,0x2748774cu,0x34b0bcb5u,0x391c0cb3u,0x4ed8aa4au,0x5b9cca4fu,0x682e6ff3u,
    0x748f82eeu,0x78a5636fu,0x84c87814u,0x8cc70208u,0x90befffau,0xa4506cebu,0xbef9a3f7u,0xc67178f2u
)
private fun UInt.ror(n: Int): UInt = (this shr n) or (this shl (32 - n))

@OptIn(ExperimentalUnsignedTypes::class)
internal fun sha256(input: ByteArray): String {
    val h = uintArrayOf(0x6a09e667u, 0xbb67ae85u, 0x3c6ef372u, 0xa54ff53au, 0x510e527fu, 0x9b05688cu, 0x1f83d9abu, 0x5be0cd19u)
    val size = ((input.size + 9 + 63) / 64) * 64
    val padded = input.copyOf(size)
    padded[input.size] = 0x80.toByte()
    val bitLength = input.size.toULong() * 8uL
    repeat(8) { i -> padded[size - 1 - i] = (bitLength shr (8 * i)).toByte() }
    val words = UIntArray(64)
    for (offset in padded.indices step 64) {
        for (i in 0 until 16) {
            var word = 0u
            for (j in 0 until 4) word = (word shl 8) or padded[offset + 4 * i + j].toUByte().toUInt()
            words[i] = word
        }
        for (i in 16 until 64) {
            val x = words[i - 15]
            val y = words[i - 2]
            words[i] = words[i - 16] + (x.ror(7) xor x.ror(18) xor (x shr 3)) + words[i - 7] + (y.ror(17) xor y.ror(19) xor (y shr 10))
        }
        var a = h[0]; var b = h[1]; var c = h[2]; var d = h[3]; var e = h[4]; var f = h[5]; var g = h[6]; var hh = h[7]
        for (i in 0 until 64) {
            val s1 = e.ror(6) xor e.ror(11) xor e.ror(25)
            val choose = (e and f) xor (e.inv() and g)
            val t1 = hh + s1 + choose + constants[i] + words[i]
            val s0 = a.ror(2) xor a.ror(13) xor a.ror(22)
            val maj = (a and b) xor (a and c) xor (b and c)
            val t2 = s0 + maj
            hh = g; g = f; f = e; e = d + t1; d = c; c = b; b = a; a = t1 + t2
        }
        uintArrayOf(a,b,c,d,e,f,g,hh).forEachIndexed { i, value -> h[i] += value }
    }
    return h.joinToString("") { it.toString(16).padStart(8, '0') }
}
