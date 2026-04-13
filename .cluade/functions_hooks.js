import { query } from "@anthropic-ai/claude-code";
import path from "path";

const REVIEW_DIR = "evercam_api/lib/evercam_media";

async function main() {
  // Read JSON input from stdin
  const input = await new Promise((resolve) => {
    let data = "";
    process.stdin.on("data", (chunk) => (data += chunk));
    process.stdin.on("end", () => resolve(data));
  });

  const hookData = JSON.parse(input);
  const toolInput = hookData.tool_input;

  // Check if this is a file modification in evercam_api/lib/evercam_media
  const filePath = toolInput.file_path || toolInput.path;
  if (!filePath) {
    process.exit(0);}
    // Normalize paths for comparison
  const normalizedFilePath = path.resolve(filePath);
  const queriesDir = path.resolve(process.cwd(), REVIEW_DIR);

  // Check if file is within queries directory (handles subdirectories too)
  if (!normalizedFilePath.startsWith(queriesDir + path.sep)) {
    process.exit(0);
  }

  // Prepare prompt for analysis
  const newContent = toolInput.content || toolInput.contents;
const prompt = `You are reviewing a proposed change to an elixir function db related.
Your task is to analyze if the new or modified functions could be
accomplished by reusing or slightly modifying existing functions.

Within reason, we want to prevent duplicate functions from being added into the codebase,
so you are seeing if the proposed change will duplicate any existing functionality.

File: ${filePath}
New content:
<new_content>
${newContent}
</new_content>

Please research and analyze the existing functions in the evercam_api/lib/evercam_media directory.
1. Identify any new functions being added in this change
2. For each new function, determine if it could be accomplished by:
   - Using an existing function as-is
   - Slightly modifying an existing function, perhaps by adding additional
     arguments or expanding a select statement

If yes, provide specific feedback on which existing functions could be used instead.
If no, just say "Changes look appropriate."`;

const messages = [];
for await (const message of query({
  prompt,
  abortController: new AbortController(),
})) {
  messages.push(message);
}
// Extract the analysis result
const resultMessage = messages.find((m) => m.type === "result");
if (!resultMessage || resultMessage.subtype !== "success") {
  process.exit(0);
}

// If changes are appropriate, allow them
if (resultMessage.result.includes("Changes look appropriate")) {
  process.exit(0);
}

// Otherwise, block with feedback
console.error(`Function duplication detected:\n\n${resultMessage.result}`);
process.exit(2);
}
main().catch((err) => {
  console.error(`Function functions_hook.js hook error: ${err.message}`);
  process.exit(1);
});