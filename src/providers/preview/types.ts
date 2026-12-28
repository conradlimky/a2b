/** What a product page says about itself for link previews: its name and a picture. */
export interface Preview {
  title: string | null;
  image: string | null;
}
export interface PreviewProvider {
  readonly id: string;
  /** null = the shop gives no preview, or can't be reached */
  read(url: string): Promise<Preview | null>;
}
