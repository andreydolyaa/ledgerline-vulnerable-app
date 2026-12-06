/**
 * Shared schema options: timestamps, `id` instead of `_id` in JSON,
 * and a list of top-level fields that never leave the server.
 */
export function schemaOptions({ hidden = [] } = {}) {
  return {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform(_doc, ret) {
        delete ret._id;
        for (const field of hidden) delete ret[field];
        return ret;
      },
    },
  };
}
