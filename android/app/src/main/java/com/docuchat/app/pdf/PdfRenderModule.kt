package com.docuchat.app.pdf

import android.graphics.Bitmap
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.io.FileOutputStream

/** Rasterizes a PDF page for the DocuChat OCR pipeline (Development Build only). */
class PdfRenderModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "PdfRenderModule"

    @ReactMethod
    fun renderPage(documentUri: String, pageNumber: Int, promise: Promise) {
        var renderer: PdfRenderer? = null
        var descriptor: ParcelFileDescriptor? = null
        try {
            val path = documentUri.removePrefix("file://")
            val file = File(path)
            if (!file.exists()) {
                promise.reject("ENOENT", "PDF file does not exist: $path")
                return
            }
            descriptor = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
            renderer = PdfRenderer(descriptor)
            if (pageNumber < 1 || pageNumber > renderer.pageCount) {
                promise.reject("ERANGE", "Page $pageNumber out of range (1..${renderer.pageCount})")
                return
            }
            val page = renderer.openPage(pageNumber - 1)
            val scale = 2f
            val width = (page.width * scale).toInt().coerceAtMost(4096)
            val height = (page.height * scale).toInt().coerceAtMost(4096)
            val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
            bitmap.eraseColor(android.graphics.Color.WHITE)
            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            page.close()

            val out = File(reactContext.cacheDir, "docuchat_page_${System.currentTimeMillis()}.jpg")
            FileOutputStream(out).use { stream ->
                bitmap.compress(Bitmap.CompressFormat.JPEG, 85, stream)
            }
            bitmap.recycle()
            promise.resolve(out.toURI().toString())
        } catch (error: Exception) {
            promise.reject("PDF_RENDER_ERROR", error.message, error)
        } finally {
            try { renderer?.close() } catch (_: Exception) {}
            try { descriptor?.close() } catch (_: Exception) {}
        }
    }

    @ReactMethod
    fun pageCount(documentUri: String, promise: Promise) {
        var renderer: PdfRenderer? = null
        var descriptor: ParcelFileDescriptor? = null
        try {
            val file = File(documentUri.removePrefix("file://"))
            descriptor = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
            renderer = PdfRenderer(descriptor)
            promise.resolve(renderer.pageCount)
        } catch (error: Exception) {
            promise.reject("PDF_RENDER_ERROR", error.message, error)
        } finally {
            try { renderer?.close() } catch (_: Exception) {}
            try { descriptor?.close() } catch (_: Exception) {}
        }
    }
}
