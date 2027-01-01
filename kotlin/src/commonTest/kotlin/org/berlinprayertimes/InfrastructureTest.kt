package org.berlinprayertimes

import kotlin.test.Test
import kotlin.test.assertEquals

class InfrastructureTest {
    @Test
    fun libraryTargetIsLinked() {
        assertEquals("berlin-unified-prayer-times-kotlin", Infrastructure.moduleName)
    }
}
