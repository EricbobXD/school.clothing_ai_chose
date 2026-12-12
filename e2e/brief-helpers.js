export async function openBriefAdjustments(page){
 const details=page.locator('.brief-adjustments');
 if(!await details.evaluate(node=>node.open))await details.locator(':scope > summary').click();
}
