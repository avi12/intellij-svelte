package com.avi12.intellijsvelte.tree

import com.avi12.intellijsvelte.documents.findFile
import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.lang.ASTNode
import com.intellij.openapi.application.ReadConstraint
import com.intellij.openapi.application.constrainedReadAction
import com.intellij.psi.PsiErrorElement
import com.intellij.psi.PsiManager
import com.intellij.psi.TokenType

/** A node of the syntax tree and its parts, spacing left out. Needs read access. */
private fun nodeOf(node: ASTNode): JsonValue {
  val range = node.textRange
  val children = node.getChildren(null).filter { it.elementType != TokenType.WHITE_SPACE }
  return jsonObject(
    Field.TYPE to node.elementType.toString().toJson(),
    Field.START to range.startOffset.toJson(),
    Field.END to range.endOffset.toJson(),
    Field.ERROR to ((node.psi as? PsiErrorElement)?.errorDescription).toJson(),
    Field.CHILDREN to JsonArray(children.map(::nodeOf))
  )
}

/** The syntax tree the IDE parsed a file into, of any language, with the text as it is typed. */
internal fun syntaxTreeHandlers(context: IdeContext): Map<String, IdeHandler> {
  val project = context.project
  return mapOf(
    MessageType.READ_SYNTAX_TREE to { data ->
      constrainedReadAction(ReadConstraint.withDocumentsCommitted(project)) {
        val file = findFile(data.requireString(Field.PATH))
        val psi = file?.let { PsiManager.getInstance(project).findFile(it) }
        psi?.let { nodeOf(it.node) } ?: JsonNull
      }
    }
  )
}
