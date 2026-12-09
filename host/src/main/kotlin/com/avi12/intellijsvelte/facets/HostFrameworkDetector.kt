package com.avi12.intellijsvelte.facets

import com.intellij.facet.FacetType
import com.intellij.framework.detection.FacetBasedFrameworkDetector
import com.intellij.framework.detection.FileContentPattern
import com.intellij.openapi.fileTypes.FileType
import com.intellij.openapi.fileTypes.FileTypeManager
import com.intellij.patterns.ElementPattern
import com.intellij.util.indexing.FileContent

/** Offers the facet [facetId] to a module that holds a file named [fileName]. */
open class HostFrameworkDetector(
  private val facetId: String,
  private val fileName: String
) : FacetBasedFrameworkDetector<HostFacet, HostFacetConfiguration>(facetId) {
  override fun getFacetType(): FacetType<HostFacet, HostFacetConfiguration> {
    val registered = FacetType.EP_NAME.extensionList.filterIsInstance<HostFacetType>()
    return checkNotNull(registered.firstOrNull { it.stringId == facetId }) { "No facet type $facetId" }
  }

  override fun getFileType(): FileType = FileTypeManager.getInstance().getFileTypeByFileName(fileName)

  override fun createSuitableFilePattern(): ElementPattern<FileContent> =
    FileContentPattern.fileContent().withName(fileName)
}
