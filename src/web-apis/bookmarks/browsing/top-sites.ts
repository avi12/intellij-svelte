import { ideLink } from "#src/ide/connection.js";
import { MessageType } from "#src/protocol/names/message-type.js";
import { toFileUrl } from "#src/web-apis/bookmarks/file-urls.js";

/** A recent project, as `chrome.topSites.MostVisitedURL`. */
export interface MostVisitedURL {
  /** The `file:` URL of the project's folder. */
  url: string;
  title: string;
}

/**
 * `chrome.topSites` over the IDE's recent projects, without the open one.
 *
 * @example
 *   const projects = await topSites.get();
 *   console.error(projects.map(({ title }) => title));
 */
export const topSites = {
  async get() {
    const projects = await ideLink().sendMessage(MessageType.READ_RECENT_PROJECTS);
    return projects.map(({ path, name }) => {
      const site: MostVisitedURL = {
        url: toFileUrl({ file: path }),
        title: name
      };
      return site;
    });
  }
};
