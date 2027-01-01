import {DwgReader,DwgStreamReaderBase} from "@node-projects/acad-ts";

// acad-ts 4.0.0 uses a signed 32-bit right shift in setPositionInBits.
// A compressed drawing can expand to >256 MiB; its bit offset then wraps
// negative (and wraps again at 512 MiB), corrupting object handles and reads.
// Use safe JS integers for the entire bit address, not just its low 32 bits.
// Installed only inside the dedicated CAD worker; no global application state.
export function setDwgBitPosition(this:DwgStreamReaderBase,position:number){
 if(!Number.isSafeInteger(position)||position<0||position>this.stream.length*8)throw new Error("DWG bit position is outside the section.");
 this.position=Math.floor(position/8);
 this.bitShift=position%8;
 if(this.bitShift>0)this.advanceByte();
}
export function readDwg(bytes:ArrayBuffer){
 DwgStreamReaderBase.prototype.setPositionInBits=setDwgBitPosition;
 return DwgReader.readFromStream(bytes);
}
