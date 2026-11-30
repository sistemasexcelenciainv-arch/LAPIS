
const {
    S3Client,
    PutObjectCommand,
    GetObjectCommand,
    DeleteObjectCommand
} = require("@aws-sdk/client-s3");

let client;

function getConfig() {
    const accountId = process.env.R2_ACCOUNT_ID;
    const accessKeyId = process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
    const bucket = process.env.R2_BUCKET_NAME;

    const endpoint = process.env.R2_ENDPOINT ||
        `https://${accountId}.r2.cloudflarestorage.com`;

    if (!accountId || !accessKeyId ||
        !secretAccessKey || !bucket || !endpoint) {
        throw new Error("Configuración incompleta de Cloudflare R2.");
    }

    return {
        bucket,
        endpoint,
        accessKeyId,
        secretAccessKey
    };
}

function getClient() {
    if (client) return client;

    const cfg = getConfig();

    client = new S3Client({
        region: "auto",
        endpoint: cfg.endpoint,
        credentials: {
            accessKeyId: cfg.accessKeyId,
            secretAccessKey: cfg.secretAccessKey
        }
    });

    return client;
}

async function uploadPrivateObject({ key, body, contentType }) {
    const cfg = getConfig();

    await getClient().send(new PutObjectCommand({
        Bucket: cfg.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: "private, no-store"
    }));

    return key;
}

async function downloadPrivateObject(key) {
    if (!key) {
        throw new Error("No se indicó la ruta de la fotografía.");
    }

    const cfg = getConfig();

    const result = await getClient().send(
        new GetObjectCommand({
            Bucket: cfg.bucket,
            Key: key
        })
    );

    const chunks = [];

    for await (const chunk of result.Body) {
        chunks.push(Buffer.from(chunk));
    }

    return {
        body: Buffer.concat(chunks),
        contentType: result.ContentType || "application/octet-stream"
    };
}

async function deletePrivateObject(key) {
    if (!key) return;

    const cfg = getConfig();

    await getClient().send(new DeleteObjectCommand({
        Bucket: cfg.bucket,
        Key: key
    }));
}

module.exports = {
    uploadPrivateObject,
    downloadPrivateObject,
    deletePrivateObject
};
