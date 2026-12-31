package com.grateful.deadly.core.network.archive.mapper

import com.grateful.deadly.core.network.archive.model.ArchiveMetadataResponse
import com.grateful.deadly.core.network.archive.model.ArchiveMetadataResponse.ArchiveFile
import org.junit.Assert.assertEquals
import org.junit.Test

class ArchiveMapperTest {

    private fun trackNames(vararg files: ArchiveFile): List<String> =
        ArchiveMapper().mapToTracks(ArchiveMetadataResponse(files = files.toList())).map { it.name }

    private fun mp3(name: String, track: String) =
        ArchiveFile(name = name, format = "VBR MP3", track = track)

    @Test
    fun `leaves out the vbr copy of a song`() {
        assertEquals(
            listOf("d1t01.mp3", "d1t02.mp3"),
            trackNames(
                mp3("d1t01.mp3", "01"),
                mp3("d1t01_vbr.mp3", "01"),
                mp3("d1t02_vbr.mp3", "02"),
                mp3("d1t02.mp3", "02"),
            ),
        )
    }

    @Test
    fun `keeps a vbr file that is the only copy`() {
        assertEquals(
            listOf("d1t01_vbr.mp3", "d1t02_vbr.mp3"),
            trackNames(mp3("d1t01_vbr.mp3", "01"), mp3("d1t02_vbr.mp3", "02")),
        )
    }
}
